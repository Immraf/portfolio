/**
 * Automated test suite for api/contact.js and portfolio email security/links.
 *
 * Uses a local mock email-provider HTTP server to verify Resend, SendGrid,
 * and Postmark integration contracts, error handling, validation, security
 * guards, rate limiting, and duplicate-submission protection.
 *
 * Run:
 *   node --test tests/contact-api.test.mjs
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { after, before, beforeEach, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import handler, {
  DEFAULT_RECIPIENT_EMAIL,
  __resetRateLimitStores,
  buildEmailContent,
  validateContactPayload,
} from "../api/contact.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");

let mockServer;
let mockBaseUrl;
let lastProviderRequest = null;
let mockBehavior = "ok";

function startMockProviderServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const chunks = [];
      req.on("data", (c) => chunks.push(c));
      req.on("end", () => {
        const raw = Buffer.concat(chunks).toString("utf8");
        lastProviderRequest = {
          method: req.method,
          url: req.url,
          headers: req.headers,
          body: raw ? JSON.parse(raw) : null,
        };

        if (mockBehavior === "fail_500") {
          res.writeHead(500, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ message: "Simulated provider failure" }));
          return;
        }

        if (mockBehavior === "missing_id") {
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ status: "maybe" }));
          return;
        }

        if (req.url === "/emails") {
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ id: "re_test_123456" }));
          return;
        }

        if (req.url === "/v3/mail/send") {
          res.writeHead(202, { "x-message-id": "sg_test_654321" });
          res.end();
          return;
        }

        if (req.url === "/email") {
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ ErrorCode: 0, MessageID: "pm_test_999" }));
          return;
        }

        res.writeHead(404);
        res.end();
      });
    });

    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}` });
    });
  });
}

function invokeHandler({ method = "POST", headers = {}, body = null, ip = "203.0.113.10" } = {}) {
  return new Promise((resolve) => {
    const reqHeaders = {
      "content-type": "application/json",
      "x-forwarded-for": ip,
      host: "portfolio-73ea.vercel.app",
      ...headers,
    };

    const req = new http.IncomingMessage(null);
    req.method = method;
    req.headers = reqHeaders;
    req.body = body;
    req.socket = { remoteAddress: ip };

    const resHeaders = {};
    let statusCode = 200;
    const chunks = [];

    const res = {
      get statusCode() {
        return statusCode;
      },
      set statusCode(val) {
        statusCode = val;
      },
      setHeader(k, v) {
        resHeaders[k.toLowerCase()] = v;
      },
      getHeader(k) {
        return resHeaders[k.toLowerCase()];
      },
      end(data) {
        if (data) chunks.push(Buffer.isBuffer(data) ? data : Buffer.from(String(data)));
        const raw = Buffer.concat(chunks).toString("utf8");
        let json = null;
        try {
          json = raw ? JSON.parse(raw) : null;
        } catch {
          json = null;
        }
        resolve({ status: statusCode, headers: resHeaders, raw, json });
      },
    };

    handler(req, res).catch((err) => {
      resolve({ status: 500, headers: resHeaders, raw: String(err), json: null });
    });
  });
}

const VALID_PAYLOAD = {
  senderName: "Jane Doe",
  senderEmail: "jane.doe@example.com",
  subject: "Graduate Network Engineer Role",
  message: "Hello Umar, I reviewed your portfolio and CV and would like to discuss a graduate role.",
  website: "",
  formLoadedAt: Date.now() - 5000,
};

before(async () => {
  const started = await startMockProviderServer();
  mockServer = started.server;
  mockBaseUrl = started.url;
});

after(() => {
  mockServer?.close();
});

beforeEach(() => {
  __resetRateLimitStores();
  lastProviderRequest = null;
  mockBehavior = "ok";
  process.env.EMAIL_PROVIDER = "resend";
  process.env.RESEND_API_KEY = "re_test_secret_key_never_leak";
  process.env.SENDGRID_API_KEY = "SG.test_secret_key_never_leak";
  process.env.POSTMARK_SERVER_TOKEN = "pm_test_secret_token_never_leak";
  process.env.CONTACT_FROM_EMAIL = "Umar Portfolio <verified@portfolio.example.com>";
  process.env.CONTACT_RECIPIENT_EMAIL = DEFAULT_RECIPIENT_EMAIL;
  process.env.EMAIL_API_BASE_URL = mockBaseUrl;
  process.env.ALLOWED_ORIGINS = "https://portfolio-73ea.vercel.app";
  process.env.RATE_LIMIT_MAX = "5";
  process.env.RATE_LIMIT_WINDOW_MS = "900000";
});

describe("Validation & Security Guards", () => {
  it("rejects empty form submissions with field errors", async () => {
    const res = await invokeHandler({ body: {} });
    assert.equal(res.status, 400);
    assert.equal(res.json.ok, false);
    assert.ok(res.json.fieldErrors.senderName);
    assert.ok(res.json.fieldErrors.senderEmail);
    assert.ok(res.json.fieldErrors.subject);
    assert.ok(res.json.fieldErrors.message);
    assert.equal(lastProviderRequest, null);
  });

  it("rejects invalid email formats", async () => {
    for (const badEmail of ["not-an-email", "a@b", "user..name@example.com", "user@example", "user @example.com"]) {
      const res = await invokeHandler({ body: { ...VALID_PAYLOAD, senderEmail: badEmail } });
      assert.equal(res.status, 400, `Expected 400 for ${badEmail}`);
      assert.ok(res.json.fieldErrors.senderEmail);
    }
  });

  it("rejects subject and message outside length limits", () => {
    const short = validateContactPayload({ ...VALID_PAYLOAD, subject: "Hi", message: "Too short" });
    assert.equal(short.ok, false);
    assert.ok(short.fieldErrors.subject);
    assert.ok(short.fieldErrors.message);

    const long = validateContactPayload({
      ...VALID_PAYLOAD,
      subject: "x".repeat(151),
      message: "y".repeat(5001),
    });
    assert.equal(long.ok, false);
    assert.ok(long.fieldErrors.subject);
    assert.ok(long.fieldErrors.message);
  });

  it("blocks header injection (CR/LF/NUL) in name, email, and subject", async () => {
    const cases = [
      { senderName: "Alice\r\nBcc: attacker@evil.com" },
      { senderEmail: "alice@example.com\r\nBcc: attacker@evil.com" },
      { subject: "Hello\nBcc: attacker@evil.com" },
      { subject: "Hello\0World" },
    ];
    for (const override of cases) {
      const res = await invokeHandler({ body: { ...VALID_PAYLOAD, ...override } });
      assert.equal(res.status, 400);
      assert.equal(lastProviderRequest, null);
    }
  });

  it("blocks recipient manipulation (to, recipient, cc, bcc)", async () => {
    for (const override of [
      { to: "attacker@evil.com" },
      { recipient: "attacker@evil.com" },
      { recipientEmail: "attacker@evil.com" },
      { cc: "other@evil.com" },
      { bcc: "secret@evil.com" },
    ]) {
      const res = await invokeHandler({ body: { ...VALID_PAYLOAD, ...override } });
      assert.equal(res.status, 400);
      assert.equal(res.json.ok, false);
      assert.equal(lastProviderRequest, null);
    }
  });

  it("blocks honeypot and instant-bot submissions", async () => {
    const hp = await invokeHandler({ body: { ...VALID_PAYLOAD, website: "https://spam-bot.example" } });
    assert.equal(hp.status, 400);
    assert.equal(lastProviderRequest, null);

    const tooFast = await invokeHandler({ body: { ...VALID_PAYLOAD, formLoadedAt: Date.now() - 100 } });
    assert.equal(tooFast.status, 400);
    assert.equal(lastProviderRequest, null);
  });

  it("escapes HTML in user-submitted content to prevent injection", () => {
    const { html } = buildEmailContent({
      senderName: '<script>alert("xss")</script>',
      senderEmail: "jane@example.com",
      subject: "Test <b>Subject</b>",
      message: '<img src=x onerror="alert(1)">\nLine two',
      recipientEmail: DEFAULT_RECIPIENT_EMAIL,
    });
    assert.ok(!html.includes("<script>"));
    assert.ok(!html.includes("<img src=x"));
    assert.ok(html.includes("&lt;script&gt;"));
    assert.ok(html.includes("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;<br>Line two"));
  });

  it("enforces HTTP method, Content-Type, payload size, and Origin allowlist", async () => {
    const getRes = await invokeHandler({ method: "GET" });
    assert.equal(getRes.status, 405);
    assert.equal(getRes.headers.allow, "POST, OPTIONS");

    const badType = await invokeHandler({
      headers: { "content-type": "text/plain" },
      body: VALID_PAYLOAD,
    });
    assert.equal(badType.status, 415);

    const bigBody = await invokeHandler({
      body: { ...VALID_PAYLOAD, message: "A".repeat(30_000) },
    });
    assert.equal(bigBody.status, 413);

    const badOrigin = await invokeHandler({
      headers: { origin: "https://malicious-site.example" },
      body: VALID_PAYLOAD,
    });
    assert.equal(badOrigin.status, 403);

    const goodOrigin = await invokeHandler({
      headers: { origin: "https://portfolio-73ea.vercel.app" },
      body: VALID_PAYLOAD,
    });
    assert.equal(goodOrigin.status, 200);
    assert.equal(goodOrigin.headers["access-control-allow-origin"], "https://portfolio-73ea.vercel.app");

    const optionsRes = await invokeHandler({
      method: "OPTIONS",
      headers: { origin: "https://portfolio-73ea.vercel.app" },
    });
    assert.equal(optionsRes.status, 204);
  });
});

describe("Email Delivery Providers & Error Handling", () => {
  it("delivers via Resend with locked recipient, verified sender, and visitor reply_to", async () => {
    const res = await invokeHandler({ body: VALID_PAYLOAD });
    assert.equal(res.status, 200);
    assert.equal(res.json.ok, true);
    assert.equal(res.json.messageId, "re_test_123456");
    assert.equal(
      res.json.message,
      "Your message has been sent successfully. Thank you for reaching out. I'll get back to you as soon as possible."
    );

    assert.equal(lastProviderRequest.url, "/emails");
    assert.equal(lastProviderRequest.headers.authorization, "Bearer re_test_secret_key_never_leak");
    assert.deepEqual(lastProviderRequest.body.to, ["umarimran274@gmail.com"]);
    assert.equal(lastProviderRequest.body.from, "Umar Portfolio <verified@portfolio.example.com>");
    assert.equal(lastProviderRequest.body.reply_to, "jane.doe@example.com");
    assert.equal(lastProviderRequest.body.subject, VALID_PAYLOAD.subject);
  });

  it("delivers via SendGrid when EMAIL_PROVIDER=sendgrid", async () => {
    process.env.EMAIL_PROVIDER = "sendgrid";
    const res = await invokeHandler({ body: VALID_PAYLOAD });
    assert.equal(res.status, 200);
    assert.equal(res.json.messageId, "sg_test_654321");
    assert.equal(lastProviderRequest.url, "/v3/mail/send");
    assert.equal(lastProviderRequest.body.personalizations[0].to[0].email, "umarimran274@gmail.com");
    assert.equal(lastProviderRequest.body.reply_to.email, "jane.doe@example.com");
  });

  it("delivers via Postmark when EMAIL_PROVIDER=postmark", async () => {
    process.env.EMAIL_PROVIDER = "postmark";
    const res = await invokeHandler({ body: VALID_PAYLOAD });
    assert.equal(res.status, 200);
    assert.equal(res.json.messageId, "pm_test_999");
    assert.equal(lastProviderRequest.url, "/email");
    assert.equal(lastProviderRequest.body.To, "umarimran274@gmail.com");
    assert.equal(lastProviderRequest.body.ReplyTo, "jane.doe@example.com");
  });

  it("never reports success when email provider fails or omits confirmation id", async () => {
    mockBehavior = "fail_500";
    const failRes = await invokeHandler({ body: VALID_PAYLOAD });
    assert.equal(failRes.status, 502);
    assert.equal(failRes.json.ok, false);
    assert.ok(!failRes.raw.includes("re_test_secret_key_never_leak"));

    mockBehavior = "missing_id";
    const missingIdRes = await invokeHandler({ body: { ...VALID_PAYLOAD, subject: "Second attempt" } });
    assert.equal(missingIdRes.status, 502);
    assert.equal(missingIdRes.json.ok, false);
  });

  it("returns 503 safely when credentials are not configured", async () => {
    delete process.env.RESEND_API_KEY;
    const res = await invokeHandler({ body: VALID_PAYLOAD });
    assert.equal(res.status, 503);
    assert.equal(res.json.ok, false);
    assert.equal(lastProviderRequest, null);
  });

  it("blocks duplicate submissions and enforces per-IP rate limiting", async () => {
    const first = await invokeHandler({ body: VALID_PAYLOAD, ip: "198.51.100.7" });
    assert.equal(first.status, 200);

    const dupe = await invokeHandler({ body: VALID_PAYLOAD, ip: "198.51.100.7" });
    assert.equal(dupe.status, 409);

    process.env.RATE_LIMIT_MAX = "3";
    __resetRateLimitStores();
    for (let i = 1; i <= 3; i++) {
      const okRes = await invokeHandler({
        body: { ...VALID_PAYLOAD, subject: `Unique message number ${i}` },
        ip: "198.51.100.99",
      });
      assert.equal(okRes.status, 200);
    }
    const blocked = await invokeHandler({
      body: { ...VALID_PAYLOAD, subject: "Fourth message should be limited" },
      ip: "198.51.100.99",
    });
    assert.equal(blocked.status, 429);
    assert.ok(Number(blocked.headers["retry-after"]) > 0);
  });
});

describe("Frontend Security & Routing Audit", () => {
  it("contains zero mailto: links in index.html and routes all email CTAs to /contact", () => {
    const indexHtml = fs.readFileSync(path.join(repoRoot, "index.html"), "utf8");
    assert.ok(!indexHtml.includes("mailto:"), "index.html must not contain mailto: links");
    assert.ok(indexHtml.includes('href="/contact"'));
    assert.ok(indexHtml.includes("umarimran274@gmail.com"));
  });

  it("exposes no API keys or email provider credentials in frontend assets", () => {
    const frontendFiles = [
      "index.html",
      "contact.html",
      "assets/js/portfolio.js",
      "assets/js/contact.js",
      "assets/css/portfolio.css",
      "assets/css/contact.css",
    ];
    const forbidden = [
      /RESEND_API_KEY/,
      /SENDGRID_API_KEY/,
      /POSTMARK_SERVER_TOKEN/,
      /UPSTASH_REDIS_REST_TOKEN/,
      /re_[A-Za-z0-9_]{10,}/,
      /SG\.[A-Za-z0-9_.-]{10,}/,
      /api\.resend\.com/,
      /api\.sendgrid\.com/,
      /api\.postmarkapp\.com/,
    ];
    for (const rel of frontendFiles) {
      const content = fs.readFileSync(path.join(repoRoot, rel), "utf8");
      for (const re of forbidden) {
        assert.ok(!re.test(content), `Found forbidden secret/provider reference ${re} in ${rel}`);
      }
    }
  });
});
