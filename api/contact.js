/**
 * Vercel Serverless Function: POST /api/contact
 *
 * Securely validates and delivers visitor messages from the in-portfolio
 * email composer (/contact) to Umar Imran Bin's fixed recipient inbox.
 *
 * Security properties:
 * - Hard-locked recipient address (ignores/rejects any client attempt to alter To/Cc/Bcc).
 * - Uses a verified server-configured `From` sender; visitor's email is set as `Reply-To`.
 * - Strict server-side validation for required fields, email format, lengths, and control chars.
 * - Header injection protection (rejects CR/LF/NUL in name, email, and subject).
 * - Honeypot + minimum fill-time bot check.
 * - Strict Origin/CORS allowlist (no wildcard `*`).
 * - Per-IP sliding-window rate limiting (Upstash Redis REST if configured; bounded in-memory fallback).
 * - Short-window duplicate content-hash suppression.
 * - Safe HTML escaping for email bodies; never exposes API keys or stack traces.
 * - Returns HTTP 200 ONLY after the email provider confirms acceptance.
 */

import crypto from "node:crypto";

export const DEFAULT_RECIPIENT_EMAIL = "umarimran274@gmail.com";
const MAX_BODY_BYTES = 24 * 1024; // 24 KB
const DEFAULT_RATE_LIMIT_MAX = 5;
const DEFAULT_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const DUPLICATE_WINDOW_MS = 60 * 1000; // 60 seconds
const MIN_FORM_FILL_MS = 1200; // 1.2 seconds
const MAX_MEMORY_ENTRIES = 2000;

export const LIMITS = Object.freeze({
  nameMin: 2,
  nameMax: 100,
  emailMax: 254,
  subjectMin: 3,
  subjectMax: 150,
  messageMin: 10,
  messageMax: 5000,
});

// Bounded in-memory stores (used per warm instance when Upstash Redis is not configured)
const ipRateStore = new Map();
const dedupeStore = new Map();

/**
 * Reset in-memory limiter/dedupe state (used by automated tests).
 */
export function __resetRateLimitStores() {
  ipRateStore.clear();
  dedupeStore.clear();
}

function pruneMap(map, now, maxAgeMs) {
  if (map.size < MAX_MEMORY_ENTRIES) return;
  for (const [key, entry] of map.entries()) {
    const ts = Array.isArray(entry) ? entry[entry.length - 1] : entry;
    if (now - ts > maxAgeMs) {
      map.delete(key);
    }
  }
  if (map.size >= MAX_MEMORY_ENTRIES) {
    const oldestKey = map.keys().next().value;
    if (oldestKey !== undefined) map.delete(oldestKey);
  }
}

function hasHeaderInjection(value) {
  return /[\r\n\0\x01-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value);
}

function stripDangerousControls(value) {
  // Preserve \n and \t inside multi-line message bodies, strip everything else.
  return value.replace(/\r\n?/g, "\n").replace(/[\0\x01-\x08\x0b\x0c\x0e-\x1f\x7f]/g, "");
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isValidEmail(email) {
  if (typeof email !== "string") return false;
  if (email.length === 0 || email.length > LIMITS.emailMax) return false;
  if (hasHeaderInjection(email) || /\s/.test(email)) return false;
  if (email.includes("..")) return false;

  const atIndex = email.indexOf("@");
  if (atIndex <= 0 || atIndex !== email.lastIndexOf("@")) return false;

  const local = email.slice(0, atIndex);
  const domain = email.slice(atIndex + 1);
  if (local.length > 64 || domain.length < 3 || domain.length > 253) return false;
  if (local.startsWith(".") || local.endsWith(".")) return false;
  if (domain.startsWith(".") || domain.endsWith(".") || !domain.includes(".")) return false;

  const localRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+$/;
  const domainRegex = /^(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,63}$/;
  return localRegex.test(local) && domainRegex.test(domain);
}

function parseFromHeader(rawFrom) {
  const trimmed = String(rawFrom ?? "").trim();
  const angleMatch = trimmed.match(/^(.*?)<([^>]+)>$/);
  if (angleMatch) {
    const name = angleMatch[1].trim().replace(/^"|"$/g, "").trim();
    const email = angleMatch[2].trim();
    return {
      raw: name ? `${name} <${email}>` : email,
      name: name || "Portfolio Contact",
      email,
    };
  }
  return { raw: trimmed, name: "Portfolio Contact", email: trimmed };
}

function getAllowedOrigins() {
  const origins = new Set(["https://portfolio-73ea.vercel.app"]);

  if (process.env.ALLOWED_ORIGINS) {
    for (const item of process.env.ALLOWED_ORIGINS.split(",")) {
      const normalized = item.trim().replace(/\/+$/, "");
      if (normalized) origins.add(normalized);
    }
  }

  if (process.env.VERCEL_URL) {
    origins.add(`https://${process.env.VERCEL_URL.trim().replace(/\/+$/, "")}`);
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    origins.add(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.trim().replace(/\/+$/, "")}`);
  }

  return origins;
}

function isLocalhostOrigin(origin) {
  try {
    const url = new URL(origin);
    return (
      (url.protocol === "http:" || url.protocol === "https:") &&
      (url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "[::1]")
    );
  } catch {
    return false;
  }
}

function isOriginAllowed(origin, req) {
  if (!origin) return true; // Same-origin non-browser clients (e.g., curl / server tests)
  const normalized = origin.trim().replace(/\/+$/, "");
  const allowed = getAllowedOrigins();
  if (allowed.has(normalized)) return true;

  // Match the exact Host header for preview deployments served from the same origin.
  const host = req?.headers?.["x-forwarded-host"] || req?.headers?.host;
  if (host) {
    try {
      const originHost = new URL(normalized).host;
      if (originHost === String(host).split(",")[0].trim()) {
        return true;
      }
    } catch {
      return false;
    }
  }

  // Allow localhost origins only outside strict production environments.
  if (process.env.NODE_ENV !== "production" && isLocalhostOrigin(normalized)) {
    return true;
  }

  return false;
}

function getClientIp(req) {
  const forwarded = req?.headers?.["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim().slice(0, 64);
  }
  const realIp = req?.headers?.["x-real-ip"];
  if (typeof realIp === "string" && realIp.trim()) {
    return realIp.trim().slice(0, 64);
  }
  return String(req?.socket?.remoteAddress || "unknown").slice(0, 64);
}

function sendJson(res, status, payload, extraHeaders = {}) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("X-Content-Type-Options", "nosniff");
  for (const [k, v] of Object.entries(extraHeaders)) {
    if (v !== undefined) res.setHeader(k, String(v));
  }
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === "object" && !Buffer.isBuffer(req.body)) {
    const approxSize = Buffer.byteLength(JSON.stringify(req.body), "utf8");
    if (approxSize > MAX_BODY_BYTES) {
      return { error: "payload_too_large" };
    }
    return { data: req.body };
  }

  if (typeof req.body === "string") {
    if (Buffer.byteLength(req.body, "utf8") > MAX_BODY_BYTES) {
      return { error: "payload_too_large" };
    }
    try {
      const parsed = JSON.parse(req.body);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return { error: "invalid_json" };
      }
      return { data: parsed };
    } catch {
      return { error: "invalid_json" };
    }
  }

  return new Promise((resolve) => {
    let total = 0;
    const chunks = [];
    let settled = false;

    req.on("data", (chunk) => {
      if (settled) return;
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        settled = true;
        resolve({ error: "payload_too_large" });
        return;
      }
      chunks.push(chunk);
    });

    req.on("end", () => {
      if (settled) return;
      settled = true;
      const raw = Buffer.concat(chunks).toString("utf8");
      if (!raw.trim()) {
        resolve({ data: {} });
        return;
      }
      try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          resolve({ error: "invalid_json" });
          return;
        }
        resolve({ data: parsed });
      } catch {
        resolve({ error: "invalid_json" });
      }
    });

    req.on("error", () => {
      if (settled) return;
      settled = true;
      resolve({ error: "invalid_json" });
    });
  });
}

function getRateLimitConfig() {
  const max = Math.max(1, Number.parseInt(process.env.RATE_LIMIT_MAX || "", 10) || DEFAULT_RATE_LIMIT_MAX);
  const windowMs = Math.max(
    10_000,
    Number.parseInt(process.env.RATE_LIMIT_WINDOW_MS || "", 10) || DEFAULT_RATE_LIMIT_WINDOW_MS
  );
  return { max, windowMs };
}

async function checkUpstashRateLimit(ip, max, windowMs) {
  const baseUrl = process.env.UPSTASH_REDIS_REST_URL?.trim().replace(/\/+$/, "");
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!baseUrl || !token) return null;

  const key = `portfolio:contact:rl:${crypto.createHash("sha256").update(ip).digest("hex").slice(0, 24)}`;
  const windowSec = Math.ceil(windowMs / 1000);

  try {
    const res = await fetch(`${baseUrl}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", key],
        ["EXPIRE", key, String(windowSec), "NX"],
        ["TTL", key],
      ]),
    });

    if (!res.ok) return null;
    const results = await res.json();
    const count = Number(results?.[0]?.result);
    const ttl = Number(results?.[2]?.result);
    if (!Number.isFinite(count)) return null;

    const retryAfterSec = Number.isFinite(ttl) && ttl > 0 ? ttl : windowSec;
    return {
      allowed: count <= max,
      remaining: Math.max(0, max - count),
      retryAfterSec,
      limit: max,
    };
  } catch {
    return null;
  }
}

async function checkRateLimit(ip) {
  const { max, windowMs } = getRateLimitConfig();
  const upstash = await checkUpstashRateLimit(ip, max, windowMs);
  if (upstash) return upstash;

  const now = Date.now();
  pruneMap(ipRateStore, now, windowMs);

  const existing = ipRateStore.get(ip) || [];
  const active = existing.filter((ts) => now - ts < windowMs);

  if (active.length >= max) {
    const oldest = active[0];
    const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    ipRateStore.set(ip, active);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec,
      limit: max,
    };
  }

  active.push(now);
  ipRateStore.set(ip, active);
  return {
    allowed: true,
    remaining: Math.max(0, max - active.length),
    retryAfterSec: 0,
    limit: max,
  };
}

function checkAndRecordDuplicate(ip, senderEmail, subject, message) {
  const now = Date.now();
  pruneMap(dedupeStore, now, DUPLICATE_WINDOW_MS);

  const fingerprint = crypto
    .createHash("sha256")
    .update(`${ip}|${senderEmail.toLowerCase()}|${subject}|${message}`)
    .digest("hex");

  const lastSentAt = dedupeStore.get(fingerprint);
  if (lastSentAt && now - lastSentAt < DUPLICATE_WINDOW_MS) {
    return { isDuplicate: true, fingerprint };
  }
  return { isDuplicate: false, fingerprint };
}

function markDuplicateSent(fingerprint) {
  dedupeStore.set(fingerprint, Date.now());
}

export function validateContactPayload(body, recipientEmail = DEFAULT_RECIPIENT_EMAIL) {
  const fieldErrors = {};

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, status: 400, error: "Invalid request payload.", fieldErrors };
  }

  // Reject any attempt to tamper with recipient / CC / BCC headers.
  for (const field of ["to", "recipient", "recipientEmail"]) {
    if (body[field] !== undefined && body[field] !== null && String(body[field]).trim() !== "") {
      if (String(body[field]).trim().toLowerCase() !== recipientEmail.toLowerCase()) {
        return {
          ok: false,
          status: 400,
          error: "Recipient address cannot be modified.",
          fieldErrors: { to: "Recipient address is locked and cannot be changed." },
        };
      }
    }
  }

  for (const field of ["cc", "bcc"]) {
    if (body[field] !== undefined && body[field] !== null && String(body[field]).trim() !== "") {
      return {
        ok: false,
        status: 400,
        error: "Additional recipients (CC/BCC) are not permitted.",
        fieldErrors: { to: "Additional recipients are not permitted." },
      };
    }
  }

  // Honeypot check (bots fill hidden website field).
  const honeypot = typeof body.website === "string" ? body.website.trim() : "";
  if (honeypot.length > 0) {
    return {
      ok: false,
      status: 400,
      error: "Submission could not be processed. Please try again.",
      fieldErrors: {},
      botDetected: true,
    };
  }

  // Optional timing check (only enforced if client sends formLoadedAt).
  if (body.formLoadedAt !== undefined && body.formLoadedAt !== null && body.formLoadedAt !== "") {
    const loadedAt = Number(body.formLoadedAt);
    const now = Date.now();
    if (!Number.isFinite(loadedAt) || loadedAt > now + 60_000 || now - loadedAt < MIN_FORM_FILL_MS) {
      return {
        ok: false,
        status: 400,
        error: "Please take a moment to complete the message before sending.",
        fieldErrors: {},
        botDetected: true,
      };
    }
  }

  const rawName = typeof body.senderName === "string" ? body.senderName : "";
  const rawEmail = typeof body.senderEmail === "string" ? body.senderEmail : "";
  const rawSubject = typeof body.subject === "string" ? body.subject : "";
  const rawMessage = typeof body.message === "string" ? body.message : "";

  if (hasHeaderInjection(rawName)) {
    fieldErrors.senderName = "Name contains invalid characters.";
  }
  if (hasHeaderInjection(rawEmail)) {
    fieldErrors.senderEmail = "Email address contains invalid characters.";
  }
  if (hasHeaderInjection(rawSubject)) {
    fieldErrors.subject = "Subject contains invalid line breaks or control characters.";
  }

  const senderName = rawName.trim().replace(/\s+/g, " ");
  const senderEmail = rawEmail.trim();
  const subject = rawSubject.trim().replace(/\s+/g, " ");
  const message = stripDangerousControls(rawMessage).trim();

  if (!fieldErrors.senderName) {
    if (!senderName) {
      fieldErrors.senderName = "Please enter your full name.";
    } else if (senderName.length < LIMITS.nameMin) {
      fieldErrors.senderName = `Your name must be at least ${LIMITS.nameMin} characters.`;
    } else if (senderName.length > LIMITS.nameMax) {
      fieldErrors.senderName = `Your name must be ${LIMITS.nameMax} characters or fewer.`;
    }
  }

  if (!fieldErrors.senderEmail) {
    if (!senderEmail) {
      fieldErrors.senderEmail = "Please enter your email address.";
    } else if (!isValidEmail(senderEmail)) {
      fieldErrors.senderEmail = "Please enter a valid email address (e.g. name@example.com).";
    }
  }

  if (!fieldErrors.subject) {
    if (!subject) {
      fieldErrors.subject = "Please enter a subject for your message.";
    } else if (subject.length < LIMITS.subjectMin) {
      fieldErrors.subject = `Subject must be at least ${LIMITS.subjectMin} characters.`;
    } else if (subject.length > LIMITS.subjectMax) {
      fieldErrors.subject = `Subject must be ${LIMITS.subjectMax} characters or fewer.`;
    }
  }

  if (!message) {
    fieldErrors.message = "Please write a message before sending.";
  } else if (message.length < LIMITS.messageMin) {
    fieldErrors.message = `Message must be at least ${LIMITS.messageMin} characters.`;
  } else if (message.length > LIMITS.messageMax) {
    fieldErrors.message = `Message must be ${LIMITS.messageMax.toLocaleString()} characters or fewer.`;
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      status: 400,
      error: "Please correct the highlighted fields and try again.",
      fieldErrors,
    };
  }

  return {
    ok: true,
    data: { senderName, senderEmail, subject, message },
  };
}

export function buildEmailContent({ senderName, senderEmail, subject, message, recipientEmail }) {
  const sentAtUtc = new Date().toISOString().replace("T", " ").slice(0, 19) + " UTC";

  const text = [
    "New message received via Umar Imran Bin Portfolio",
    "────────────────────────────────────────────────",
    `From (Name):     ${senderName}`,
    `Reply-To Email:  ${senderEmail}`,
    `To:              ${recipientEmail}`,
    `Subject:         ${subject}`,
    `Sent At:         ${sentAtUtc}`,
    "",
    "Message:",
    "────────────────────────────────────────────────",
    message,
    "",
    "────────────────────────────────────────────────",
    "Replying to this email will respond directly to the sender.",
  ].join("\n");

  const safeName = escapeHtml(senderName);
  const safeEmail = escapeHtml(senderEmail);
  const safeSubject = escapeHtml(subject);
  const safeRecipient = escapeHtml(recipientEmail);
  const safeMessage = escapeHtml(message).replace(/\n/g, "<br>");

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><title>${safeSubject}</title></head>
<body style="margin:0;padding:24px;background:#f4f7fb;font-family:Inter,'Segoe UI',Arial,sans-serif;color:#1f2933;">
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:620px;margin:0 auto;background:#ffffff;border:1px solid #d8e2ec;border-radius:10px;overflow:hidden;">
    <tr>
      <td style="background:#0b2545;padding:20px 24px;border-bottom:3px solid #0891b2;">
        <p style="margin:0;font-size:12px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:#22d3ee;">Portfolio Contact Message</p>
        <h1 style="margin:6px 0 0;font-size:18px;font-weight:700;color:#ffffff;line-height:1.35;">${safeSubject}</h1>
      </td>
    </tr>
    <tr>
      <td style="padding:20px 24px;background:#f8fafc;border-bottom:1px solid #e6edf4;">
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="font-size:14px;line-height:1.5;">
          <tr>
            <td style="padding:3px 12px 3px 0;color:#52606d;font-weight:600;width:96px;">From</td>
            <td style="padding:3px 0;color:#0b2545;font-weight:600;">${safeName}</td>
          </tr>
          <tr>
            <td style="padding:3px 12px 3px 0;color:#52606d;font-weight:600;">Reply-To</td>
            <td style="padding:3px 0;"><a href="mailto:${safeEmail}" style="color:#0e7490;text-decoration:none;font-weight:600;">${safeEmail}</a></td>
          </tr>
          <tr>
            <td style="padding:3px 12px 3px 0;color:#52606d;font-weight:600;">To</td>
            <td style="padding:3px 0;color:#1f2933;">${safeRecipient}</td>
          </tr>
          <tr>
            <td style="padding:3px 12px 3px 0;color:#52606d;font-weight:600;">Sent</td>
            <td style="padding:3px 0;color:#52606d;">${escapeHtml(sentAtUtc)}</td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding:24px;font-size:15px;line-height:1.7;color:#1f2933;">
        ${safeMessage}
      </td>
    </tr>
    <tr>
      <td style="padding:14px 24px;background:#f4f7fb;border-top:1px solid #e6edf4;font-size:12px;color:#52606d;">
        Sent from your portfolio email composer. Hit <strong>Reply</strong> to respond directly to ${safeName} (${safeEmail}).
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { text, html };
}

function getProviderConfig() {
  const provider = (process.env.EMAIL_PROVIDER || "resend").trim().toLowerCase();
  const recipientEmail = (process.env.CONTACT_RECIPIENT_EMAIL || DEFAULT_RECIPIENT_EMAIL).trim();
  const fromRaw = (process.env.CONTACT_FROM_EMAIL || "").trim();

  if (!isValidEmail(recipientEmail)) {
    return { configured: false, reason: "invalid_recipient_config" };
  }

  const parsedFrom = parseFromHeader(fromRaw);
  if (!fromRaw || !isValidEmail(parsedFrom.email)) {
    return { configured: false, reason: "missing_from_email" };
  }

  if (provider === "resend") {
    const apiKey = (process.env.RESEND_API_KEY || "").trim();
    if (!apiKey) return { configured: false, reason: "missing_api_key", provider };
    return { configured: true, provider, apiKey, from: parsedFrom, recipientEmail };
  }

  if (provider === "sendgrid") {
    const apiKey = (process.env.SENDGRID_API_KEY || "").trim();
    if (!apiKey) return { configured: false, reason: "missing_api_key", provider };
    return { configured: true, provider, apiKey, from: parsedFrom, recipientEmail };
  }

  if (provider === "postmark") {
    const serverToken = (process.env.POSTMARK_SERVER_TOKEN || "").trim();
    if (!serverToken) return { configured: false, reason: "missing_api_key", provider };
    return { configured: true, provider, apiKey: serverToken, from: parsedFrom, recipientEmail };
  }

  return { configured: false, reason: "unsupported_provider", provider };
}

async function deliverViaProvider(config, payload) {
  const { senderName, senderEmail, subject, text, html } = payload;
  const overrideBase = (process.env.EMAIL_API_BASE_URL || "").trim().replace(/\/+$/, "");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);

  try {
    if (config.provider === "resend") {
      const endpoint = overrideBase ? `${overrideBase}/emails` : "https://api.resend.com/emails";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${config.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: config.from.raw,
          to: [config.recipientEmail],
          reply_to: senderEmail,
          subject,
          text,
          html,
        }),
        signal: controller.signal,
      });

      const bodyText = await res.text();
      let parsed = null;
      try {
        parsed = bodyText ? JSON.parse(bodyText) : null;
      } catch {
        parsed = null;
      }

      if (!res.ok || !parsed?.id) {
        console.error("[contact-api] Resend rejected request:", res.status);
        return { accepted: false, status: res.status };
      }
      return { accepted: true, messageId: String(parsed.id) };
    }

    if (config.provider === "sendgrid") {
      const endpoint = overrideBase ? `${overrideBase}/v3/mail/send` : "https://api.sendgrid.com/v3/mail/send";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${config.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          personalizations: [{ to: [{ email: config.recipientEmail }] }],
          from: { email: config.from.email, name: config.from.name },
          reply_to: { email: senderEmail, name: senderName },
          subject,
          content: [
            { type: "text/plain", value: text },
            { type: "text/html", value: html },
          ],
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        console.error("[contact-api] SendGrid rejected request:", res.status);
        return { accepted: false, status: res.status };
      }
      const msgId = res.headers.get("x-message-id") || "sendgrid-accepted";
      return { accepted: true, messageId: msgId };
    }

    if (config.provider === "postmark") {
      const endpoint = overrideBase ? `${overrideBase}/email` : "https://api.postmarkapp.com/email";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "X-Postmark-Server-Token": config.apiKey,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          From: config.from.raw,
          To: config.recipientEmail,
          ReplyTo: senderEmail,
          Subject: subject,
          TextBody: text,
          HtmlBody: html,
          MessageStream: "outbound",
        }),
        signal: controller.signal,
      });

      const bodyText = await res.text();
      let parsed = null;
      try {
        parsed = bodyText ? JSON.parse(bodyText) : null;
      } catch {
        parsed = null;
      }

      if (!res.ok || parsed?.ErrorCode !== 0 || !parsed?.MessageID) {
        console.error("[contact-api] Postmark rejected request:", res.status);
        return { accepted: false, status: res.status };
      }
      return { accepted: true, messageId: String(parsed.MessageID) };
    }

    return { accepted: false, status: 500 };
  } catch (err) {
    console.error("[contact-api] Provider delivery error:", err?.name || "Error");
    return { accepted: false, status: 502 };
  } finally {
    clearTimeout(timeout);
  }
}

export default async function handler(req, res) {
  const origin = req?.headers?.origin;
  const originAllowed = isOriginAllowed(origin, req);

  if (origin && !originAllowed) {
    return sendJson(res, 403, {
      ok: false,
      error: "Origin is not allowed to access this endpoint.",
    });
  }

  const corsHeaders = origin
    ? {
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Max-Age": "600",
        Vary: "Origin",
      }
    : { Vary: "Origin" };

  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    for (const [k, v] of Object.entries(corsHeaders)) {
      res.setHeader(k, String(v));
    }
    res.end();
    return;
  }

  if (req.method !== "POST") {
    return sendJson(
      res,
      405,
      { ok: false, error: "Method not allowed. Use POST." },
      { ...corsHeaders, Allow: "POST, OPTIONS" }
    );
  }

  const contentType = String(req?.headers?.["content-type"] || "").toLowerCase();
  if (!contentType.includes("application/json")) {
    return sendJson(
      res,
      415,
      { ok: false, error: "Unsupported Content-Type. Expected application/json." },
      corsHeaders
    );
  }

  const bodyResult = await readJsonBody(req);
  if (bodyResult.error === "payload_too_large") {
    return sendJson(
      res,
      413,
      { ok: false, error: "Message payload is too large." },
      corsHeaders
    );
  }
  if (bodyResult.error === "invalid_json") {
    return sendJson(
      res,
      400,
      { ok: false, error: "Request body must be valid JSON." },
      corsHeaders
    );
  }

  const recipientEmail = (process.env.CONTACT_RECIPIENT_EMAIL || DEFAULT_RECIPIENT_EMAIL).trim();
  const validation = validateContactPayload(bodyResult.data, recipientEmail);
  if (!validation.ok) {
    return sendJson(
      res,
      validation.status,
      {
        ok: false,
        error: validation.error,
        fieldErrors: validation.fieldErrors,
      },
      corsHeaders
    );
  }

  const ip = getClientIp(req);
  const { senderName, senderEmail, subject, message } = validation.data;

  // Check duplicate submission before consuming a rate-limit slot unnecessarily?
  // Checking rate limit first protects against brute-force flooding of distinct payloads.
  const rate = await checkRateLimit(ip);
  const rateHeaders = {
    ...corsHeaders,
    "X-RateLimit-Limit": rate.limit,
    "X-RateLimit-Remaining": rate.remaining,
  };

  if (!rate.allowed) {
    return sendJson(
      res,
      429,
      {
        ok: false,
        error: `Too many messages sent recently. Please wait ${Math.ceil(rate.retryAfterSec / 60)} minute(s) before trying again.`,
      },
      { ...rateHeaders, "Retry-After": rate.retryAfterSec }
    );
  }

  const dupe = checkAndRecordDuplicate(ip, senderEmail, subject, message);
  if (dupe.isDuplicate) {
    return sendJson(
      res,
      409,
      {
        ok: false,
        error: "This message was just sent. Please wait a moment before sending it again.",
      },
      rateHeaders
    );
  }

  const providerConfig = getProviderConfig();
  if (!providerConfig.configured) {
    console.error("[contact-api] Email provider not configured:", providerConfig.reason);
    return sendJson(
      res,
      503,
      {
        ok: false,
        error:
          "The email service is not configured yet on the server. Please use the \"Open in My Email App\" option below or try again later.",
      },
      rateHeaders
    );
  }

  const { text, html } = buildEmailContent({
    senderName,
    senderEmail,
    subject,
    message,
    recipientEmail: providerConfig.recipientEmail,
  });

  const delivery = await deliverViaProvider(providerConfig, {
    senderName,
    senderEmail,
    subject,
    text,
    html,
  });

  if (!delivery.accepted) {
    return sendJson(
      res,
      502,
      {
        ok: false,
        error:
          "We could not deliver your message right now due to an email service error. Your message has been kept — please try again shortly or use \"Open in My Email App\".",
      },
      rateHeaders
    );
  }

  markDuplicateSent(dupe.fingerprint);

  return sendJson(
    res,
    200,
    {
      ok: true,
      message:
        "Your message has been sent successfully. Thank you for reaching out. I'll get back to you as soon as possible.",
      messageId: delivery.messageId,
    },
    rateHeaders
  );
}
