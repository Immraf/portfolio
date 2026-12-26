/**
 * Builds both:
 *   1. cv.html               (photograph-free web preview page, pre-rendered)
 *   2. Umar_Imran_Bin_CV.pdf (dedicated print-only export via headless Chrome)
 *
 * Run from repository root:
 *   node cv/build-pdf.mjs
 *
 * Strictly verifies that zero profile photograph / <img> references and zero
 * outdated student terms appear in the rendered CV output.
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { cvData } from "./cv-data.js";
import { renderCvDocument } from "./cv-template.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const cssPath = path.join(__dirname, "cv.css");
const cssContent = fs.readFileSync(cssPath, "utf8");

const previewOutPath = path.join(repoRoot, "cv.html");
const pdfOutPath = path.join(repoRoot, cvData.meta.pdfFilename);
const tempPrintHtmlPath = path.join(__dirname, ".cv-print.html");

const cvMarkup = renderCvDocument(cvData);

// Automated guardrails on rendered CV content
const forbiddenPatterns = [
  { name: "<img> element", regex: /<img\b/i },
  { name: "avatar reference", regex: /avatar\.(?:jpg|jpeg|png|webp|gif)/i },
  { name: "background-image", regex: /background-image\s*:/i },
  { name: "outdated 'Final-Year Student'", regex: /final-?year\s+student/i },
  { name: "outdated '400 Level'", regex: /400\s*level/i },
  { name: "outdated 'Expected Graduation / Expected 2026'", regex: /expected\s+(?:graduation|2026)/i },
  { name: "outdated 'Undergraduate Student'", regex: /undergraduate\s+student/i },
  { name: "omitted CGPA 3.14", regex: /3\.14/ },
];

for (const check of forbiddenPatterns) {
  if (check.regex.test(cvMarkup)) {
    throw new Error(`CV validation failed: found forbidden ${check.name} in rendered CV markup.`);
  }
}

function buildPreviewHtml(markup) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="description" content="Curriculum Vitae of Umar Imran Bin — Computer Science Graduate (Network Engineering, Cybersecurity, AI &amp; Machine Learning).">
  <title>${cvData.meta.documentTitle}</title>
  <link rel="stylesheet" href="cv/cv.css">
</head>
<body>
  <header class="preview-toolbar no-print" aria-label="CV actions">
    <div class="toolbar-meta">
      <span class="toolbar-title">Umar Imran Bin &mdash; Curriculum Vitae</span>
      <span class="toolbar-sub">ATS-friendly, single-column, photograph-free edition (${cvData.meta.lastUpdated})</span>
    </div>
    <div class="toolbar-actions">
      <a class="toolbar-btn toolbar-btn-outline" href="./index.html">&larr; Back to Portfolio</a>
      <a class="toolbar-btn toolbar-btn-outline" href="/contact">Email Me</a>
      <button type="button" class="toolbar-btn toolbar-btn-navy" onclick="window.print()">Print / Save PDF</button>
      <a class="toolbar-btn toolbar-btn-primary" href="./${cvData.meta.pdfFilename}" download="${cvData.meta.pdfFilename}">Download PDF</a>
    </div>
  </header>

  ${markup}
</body>
</html>
`;
}

function buildPrintOnlyHtml(markup, inlineCss) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${cvData.meta.documentTitle}</title>
  <style>
${inlineCss}
  </style>
</head>
<body class="pdf-export-mode">
  ${markup}
</body>
</html>
`;
}

fs.writeFileSync(previewOutPath, buildPreviewHtml(cvMarkup), "utf8");
fs.writeFileSync(tempPrintHtmlPath, buildPrintOnlyHtml(cvMarkup, cssContent), "utf8");

try {
  const chromeCandidates = [
    process.env.CHROME_PATH,
    "google-chrome",
    "chromium",
    "chromium-browser",
    "/usr/bin/google-chrome",
  ].filter(Boolean);

  let chromeBin = null;
  for (const candidate of chromeCandidates) {
    try {
      execFileSync(candidate, ["--version"], { stdio: "ignore" });
      chromeBin = candidate;
      break;
    } catch {
      // try next candidate
    }
  }

  if (!chromeBin) {
    throw new Error("No headless Chromium/Chrome binary found to render PDF.");
  }

  const fileUrl = pathToFileURL(tempPrintHtmlPath).href;

  execFileSync(
    chromeBin,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-sandbox",
      "--no-pdf-header-footer",
      `--print-to-pdf=${pdfOutPath}`,
      fileUrl,
    ],
    { stdio: "pipe" }
  );

  const stats = fs.statSync(pdfOutPath);
  console.log(`Built cv.html (${fs.statSync(previewOutPath).size} bytes)`);
  console.log(`Built ${cvData.meta.pdfFilename} (${stats.size} bytes)`);
} finally {
  if (fs.existsSync(tempPrintHtmlPath)) {
    fs.unlinkSync(tempPrintHtmlPath);
  }
}
