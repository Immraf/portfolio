/**
 * Lightweight local development server that mirrors Vercel's production routing:
 * - Clean URLs (/contact -> contact.html)
 * - Rewrite (/contact/email -> contact.html)
 * - Static file serving with MIME types
 * - Mounts api/contact.js at POST /api/contact
 *
 * Usage:
 *   node scripts/dev-server.mjs
 *
 * Optionally loads key=value pairs from `.env.local` (if present).
 */

import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import contactHandler from "../api/contact.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");

function loadEnvFile(filename) {
  const fullPath = path.join(repoRoot, filename);
  if (!fs.existsSync(fullPath)) return;
  const content = fs.readFileSync(fullPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    let value = line.slice(eqIdx + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

loadEnvFile(".env.local");
loadEnvFile(".env");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".pdf": "application/pdf",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
};

const PORT = Number.parseInt(process.env.PORT || "3000", 10);
const HOST = process.env.HOST || "127.0.0.1";

// Block direct HTTP access to private/server files
function isBlockedPath(pathname) {
  const lower = pathname.toLowerCase();
  if (lower.startsWith("/.env") || lower.startsWith("/.git")) return true;
  if (lower.startsWith("/node_modules")) return true;
  if (lower.startsWith("/api/")) return true;
  if (lower.startsWith("/scripts/")) return true;
  if (lower.startsWith("/tests/")) return true;
  if (lower === "/package.json" || lower === "/package-lock.json" || lower === "/vercel.json") return true;
  return false;
}

function resolveStaticFile(pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }

  // Apply Vercel-equivalent rewrites & cleanUrls
  let candidate = decoded;
  if (candidate === "/" || candidate === "") {
    candidate = "/index.html";
  } else if (candidate === "/contact" || candidate === "/contact/" || candidate === "/contact/email" || candidate === "/contact/email/") {
    candidate = "/contact.html";
  } else if (candidate === "/cv" || candidate === "/cv/") {
    candidate = "/cv.html";
  }

  if (isBlockedPath(candidate)) return null;

  const safePath = path.normalize(candidate).replace(/^(\.\.[/\\])+/, "");
  let fullPath = path.join(repoRoot, safePath);

  if (!fullPath.startsWith(repoRoot + path.sep)) return null;

  if (fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
    return fullPath;
  }

  if (!path.extname(fullPath)) {
    const htmlCandidate = `${fullPath}.html`;
    if (htmlCandidate.startsWith(repoRoot + path.sep) && fs.existsSync(htmlCandidate) && fs.statSync(htmlCandidate).isFile()) {
      return htmlCandidate;
    }
  }

  return null;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || `${HOST}:${PORT}`}`);

  if (url.pathname === "/api/contact") {
    try {
      await contactHandler(req, res);
    } catch (err) {
      console.error("[dev-server] Unhandled error in /api/contact:", err?.message || err);
      if (!res.headersSent) {
        res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ ok: false, error: "Internal server error." }));
      }
    }
    return;
  }

  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { "Content-Type": "text/plain; charset=utf-8", Allow: "GET, HEAD" });
    res.end("Method Not Allowed");
    return;
  }

  const filePath = resolveStaticFile(url.pathname);
  if (!filePath) {
    res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
    res.end("<!DOCTYPE html><html><head><title>404 Not Found</title></head><body><h1>404 Not Found</h1><p><a href=\"/\">Return to portfolio</a></p></body></html>");
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || "application/octet-stream";
  const stat = fs.statSync(filePath);

  res.writeHead(200, {
    "Content-Type": contentType,
    "Content-Length": stat.size,
    "X-Content-Type-Options": "nosniff",
  });

  if (req.method === "HEAD") {
    res.end();
    return;
  }

  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, HOST, () => {
  console.log(`Portfolio dev server running at http://${HOST}:${PORT}`);
  console.log(`  Homepage:       http://${HOST}:${PORT}/`);
  console.log(`  Email composer: http://${HOST}:${PORT}/contact`);
  console.log(`  API endpoint:   http://${HOST}:${PORT}/api/contact`);
});
