/**
 * Builds index.html directly from cv/cv-data.js so the portfolio homepage
 * and standalone CV (cv.html + Umar_Imran_Bin_CV.pdf) stay 100% synchronized.
 *
 * Run from repository root:
 *   node cv/build-portfolio.mjs
 *
 * Note: The profile photograph (assets/images/avatar.jpg) is intentionally used
 * ONLY in the portfolio homepage and NEVER in cv.html or Umar_Imran_Bin_CV.pdf.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { cvData } from "./cv-data.js";
import { servicesMeta, serviceCategories, buildWhatsAppUrl } from "./services-data.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const outPath = path.join(repoRoot, "index.html");
const pdfPath = path.join(repoRoot, cvData.meta.pdfFilename);

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function serviceIconSvg(icon) {
  const icons = {
    laptop: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"></rect><line x1="2" y1="20" x2="22" y2="20"></line></svg>`,
    clipboard: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"></path><rect x="9" y="3" width="6" height="4" rx="1"></rect><path d="m9 14 2 2 4-4"></path></svg>`,
    printer: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg>`,
    "credit-card": `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="2"></rect><line x1="2" y1="10" x2="22" y2="10"></line></svg>`,
    scissors: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="6" cy="6" r="3"></circle><circle cx="6" cy="18" r="3"></circle><line x1="20" y1="4" x2="8.12" y2="15.88"></line><line x1="14.47" y1="14.48" x2="20" y2="20"></line><line x1="8.12" y1="8.12" x2="12" y2="12"></line></svg>`,
  };
  return icons[icon] || icons.laptop;
}

function classifyCredential(cred) {
  const t = cred.credentialType.toLowerCase();
  if (t.includes("training")) return "training";
  if (t.includes("programme")) return "programme";
  if (t.includes("appointment") || t.includes("volunteer")) return "leadership";
  return "event";
}

const pdfBytes = fs.existsSync(pdfPath) ? fs.statSync(pdfPath).size : 0;
const pdfSizeKb = pdfBytes > 0 ? `${Math.round(pdfBytes / 1024)} KB` : "PDF";
const emailHref = "/contact";
const emailInquiryHref =
  "/contact?subject=Opportunity%20%2F%20CV%20Inquiry%20%E2%80%94%20Umar%20Imran%20Bin";
const linkedin = cvData.profile.contacts.find((c) => c.type === "linkedin");
const github = cvData.profile.contacts.find((c) => c.type === "github");
const phone = cvData.profile.contacts.find((c) => c.type === "phone");
const portfolio = cvData.profile.contacts.find((c) => c.type === "portfolio");

const skillsHtml = cvData.skills
  .map(
    (group) => `
        <article class="skill-card">
          <h3>${esc(group.category)}</h3>
          <ul class="skill-items">
            ${group.items.map((item) => `<li>${esc(item)}</li>`).join("\n            ")}
          </ul>
        </article>`
  )
  .join("\n");

const projectsHtml = cvData.projects
  .map(
    (proj) => `
        <article class="project-card${proj.featured ? " project-card-featured" : ""}">
          <div class="project-meta-line">
            <span class="project-status">${esc(proj.status)}</span>
          </div>
          <h3>${esc(proj.title)}</h3>
          <p class="project-summary">${esc(proj.summary)}</p>
          <ul class="project-bullets">
            ${proj.highlights.map((h) => `<li>${esc(h)}</li>`).join("\n            ")}
          </ul>
          <div class="tech-tags" aria-label="Technologies used">
            ${proj.technologies.map((tech) => `<span class="tech-tag">${esc(tech)}</span>`).join("")}
          </div>
          <div class="project-footer">
            <a class="text-link" href="${esc(proj.repoUrl)}" target="_blank" rel="noopener noreferrer">
              View repository (${esc(proj.repoLabel)}) &rarr;
            </a>
          </div>
        </article>`
  )
  .join("\n");

const formalHtml = cvData.leadership
  .map(
    (item) => `
            <article class="exp-card exp-card-formal">
              <span class="exp-type-badge">${esc(item.type)}</span>
              <div class="exp-head">
                <h3>${esc(item.role)}</h3>
                <span class="exp-date">${esc(item.dateRange)}</span>
              </div>
              <p class="exp-org">${esc(item.organization)}${
                item.location ? ` &middot; ${esc(item.location)}` : ""
              }</p>
              <ul class="exp-list">
                ${item.highlights.map((h) => `<li>${esc(h)}</li>`).join("\n                ")}
              </ul>
            </article>`
  )
  .join("\n");

const volunteerHtml = cvData.volunteering
  .map(
    (item) => `
            <article class="exp-card">
              <div class="exp-head">
                <h3>${esc(item.role)}</h3>
                <span class="exp-date">${esc(item.dateRange)}</span>
              </div>
              <p class="exp-org">${esc(item.organization)}</p>
              <p class="exp-desc">${esc(item.description)}</p>
            </article>`
  )
  .join("\n");

const counts = {
  all: cvData.credentials.length,
  training: 0,
  programme: 0,
  event: 0,
  leadership: 0,
};
cvData.credentials.forEach((c) => {
  counts[classifyCredential(c)] += 1;
});

const credentialsHtml = cvData.credentials
  .map((cred, idx) => {
    const cat = classifyCredential(cred);
    return `
          <li class="cred-row" data-cred-category="${cat}">
            <span class="cred-index">${idx + 1}.</span>
            <div>
              <div class="cred-title">${esc(cred.title)}</div>
              <div class="cred-meta">${esc(cred.issuer)} &middot; <span class="cred-type">${esc(
                cred.credentialType
              )}</span></div>
            </div>
            <span class="cred-date">${esc(cred.date)}</span>
          </li>`;
  })
  .join("\n");

const servicesHtml = serviceCategories
  .map((svc) => {
    const waUrl = buildWhatsAppUrl(svc.whatsappTopic);
    return `
        <article class="service-card" id="service-${esc(svc.id)}">
          <div class="service-media">
            <img src="${esc(svc.image)}" alt="${esc(svc.imageAlt)}" loading="lazy" width="880" height="495">
            <span class="service-icon-badge" aria-hidden="true">${serviceIconSvg(svc.icon)}</span>
          </div>
          <div class="service-body">
            <h3>${esc(svc.title)}</h3>
            <p class="service-desc">${esc(svc.description)}</p>
            <ul class="service-list">
              ${svc.items.map((item) => `<li>${esc(item)}</li>`).join("\n              ")}
            </ul>
            <div class="service-actions">
              <a
                href="${esc(waUrl)}"
                target="_blank"
                rel="noopener noreferrer"
                class="btn btn-cyan btn-sm"
                aria-label="Request ${esc(svc.title)} on WhatsApp"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path>
                </svg>
                Request Service
              </a>
              <a href="#contact" class="service-contact-link">Contact section &rarr;</a>
            </div>
          </div>
        </article>`;
  })
  .join("\n");

const whatsappGeneralUrl = `https://wa.me/${servicesMeta.whatsappDigits}?text=${encodeURIComponent(
  `Hello Umar (${servicesMeta.brandName}), I would like to enquire about your services.`
)}`;

const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="description" content="Umar Imran Bin — Computer Science graduate specializing in Network Engineering, Cybersecurity, AI/ML, and Digital$Money digital solutions in Keffi and online.">
  <title>Umar Imran Bin — Computer Science Graduate | Networking, Cybersecurity, AI/ML &amp; Digital Solutions</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="assets/css/portfolio.css">
</head>
<body>
  <a href="#main-content" class="skip-link">Skip to main content</a>

  <!-- ── Navigation ── -->
  <header class="site-header">
    <div class="container nav-inner">
      <a href="#top" class="brand" aria-label="Umar Imran Bin — Home">
        <span class="brand-mark" aria-hidden="true">UIB</span>
        <span>Umar Imran Bin</span>
      </a>

      <nav aria-label="Primary navigation">
        <ul class="nav-links">
          <li><a href="#about">About</a></li>
          <li><a href="#competencies">Competencies</a></li>
          <li><a href="#projects">Projects</a></li>
          <li><a href="#experience">Experience</a></li>
          <li><a href="#credentials">Credentials</a></li>
          <li><a href="#services">Services</a></li>
          <li><a href="#cv">CV</a></li>
          <li><a href="${emailHref}">Contact</a></li>
        </ul>
      </nav>

      <div class="nav-actions">
        <a href="${esc(cvData.meta.pdfFilename)}" download="${esc(cvData.meta.pdfFilename)}" class="btn btn-cyan btn-sm">
          Download CV
        </a>
        <button
          type="button"
          id="menuToggle"
          class="menu-toggle"
          aria-expanded="false"
          aria-controls="mobileDrawer"
          aria-label="Open navigation menu"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
            <line x1="3" y1="6" x2="21" y2="6"></line>
            <line x1="3" y1="12" x2="21" y2="12"></line>
            <line x1="3" y1="18" x2="21" y2="18"></line>
          </svg>
        </button>
      </div>
    </div>

    <div id="mobileDrawer" class="mobile-drawer" aria-label="Mobile navigation">
      <ul>
        <li><a href="#about">About</a></li>
        <li><a href="#competencies">Competencies</a></li>
        <li><a href="#projects">Projects</a></li>
        <li><a href="#experience">Experience</a></li>
        <li><a href="#credentials">Credentials</a></li>
        <li><a href="#services">Digital Services</a></li>
        <li><a href="#cv">Curriculum Vitae</a></li>
        <li><a href="${emailHref}">Contact</a></li>
      </ul>
      <div class="mobile-drawer-actions">
        <a href="${esc(cvData.meta.pdfFilename)}" download="${esc(cvData.meta.pdfFilename)}" class="btn btn-cyan">
          Download CV (PDF)
        </a>
        <a href="cv.html" class="btn btn-outline">Preview CV</a>
        <a href="${emailHref}" class="btn btn-navy">Email Me</a>
      </div>
    </div>
  </header>

  <main id="main-content">
    <!-- ── Hero (Profile photograph is displayed here only, never in the CV PDF) ── -->
    <section class="hero" id="top">
      <div class="container hero-grid">
        <div>
          <p class="hero-eyebrow">Computer Science Graduate &middot; Class of 2026</p>
          <h1>${esc(cvData.profile.fullName)}</h1>
          <p class="hero-role">${esc(servicesMeta.portfolioHeadline)}</p>
          <p class="hero-summary">
            B.Sc. Computer Science graduate from Nasarawa State University, Keffi, with practical foundations in
            routing and switching, TCP/IP, cybersecurity, and machine learning. Passionate about building secure,
            dependable, and human-centered technology solutions.
          </p>

          <div class="hero-cta-row">
            <a href="${esc(cvData.meta.pdfFilename)}" download="${esc(cvData.meta.pdfFilename)}" class="btn btn-cyan btn-lg">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                <polyline points="7 10 12 15 17 10"></polyline>
                <line x1="12" y1="15" x2="12" y2="3"></line>
              </svg>
              Download CV (PDF)
            </a>
            <a href="cv.html" class="btn btn-outline-light btn-lg">Preview CV</a>
            <a href="${emailHref}" class="btn btn-outline-light btn-lg">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
                <polyline points="22,6 12,13 2,6"></polyline>
              </svg>
              Email Me
            </a>
          </div>

          <div class="hero-meta-row">
            <span>${esc(cvData.profile.location)}</span>
            <a class="hero-meta-link" href="${esc(linkedin.href)}" target="_blank" rel="noopener noreferrer">LinkedIn</a>
            <a class="hero-meta-link" href="${esc(github.href)}" target="_blank" rel="noopener noreferrer">GitHub</a>
            <a class="hero-meta-link" href="${emailHref}">umarimran274@gmail.com</a>
          </div>
        </div>

        <aside class="portrait-card" aria-label="Profile photograph">
          <div class="portrait-frame">
            <img src="assets/images/avatar.jpg" alt="Portrait of Umar Imran Bin">
          </div>
          <div class="portrait-caption">
            <p class="portrait-name">${esc(cvData.profile.fullName)}</p>
            <p class="portrait-detail">B.Sc. Computer Science &middot; Second Class Lower Division</p>
          </div>
        </aside>
      </div>
    </section>

    <!-- ── About & Academic Profile ── -->
    <section class="section" id="about">
      <div class="container">
        <header class="section-header">
          <p class="section-label">About</p>
          <h2 class="section-title">Grounded in networking, security, and applied AI</h2>
        </header>

        <div class="about-grid">
          <div class="about-prose">
            <p>${esc(cvData.summary)}</p>
            <p>
              Alongside technical study and project engineering, I have spent three years (2024&ndash;2026) contributing
              to community technology and digital literacy programmes through American Spaces Nigeria / Window on America
              Keffi, and currently serve as Director, Membership &amp; Welfare for the FutureProof NSUKites AI &amp;
              Machine Learning Club (2026/2027 tenure).
            </p>
          </div>

          <dl class="facts-panel" aria-label="Academic and professional summary">
            <div class="facts-row">
              <dt class="facts-label">Degree</dt>
              <dd class="facts-value">B.Sc. Computer Science (Second Class Lower)</dd>
            </div>
            <div class="facts-row">
              <dt class="facts-label">Institution</dt>
              <dd class="facts-value">Nasarawa State University, Keffi</dd>
            </div>
            <div class="facts-row">
              <dt class="facts-label">Graduation</dt>
              <dd class="facts-value">Class of 2026</dd>
            </div>
            <div class="facts-row">
              <dt class="facts-label">Experience</dt>
              <dd class="facts-value">Window on America Keffi (2024&ndash;2026, 3 yrs)</dd>
            </div>
            <div class="facts-row">
              <dt class="facts-label">Credentials</dt>
              <dd class="facts-value">14 consolidated entries</dd>
            </div>
            <div class="facts-row">
              <dt class="facts-label">Location</dt>
              <dd class="facts-value">${esc(cvData.profile.location)}</dd>
            </div>
          </dl>
        </div>
      </div>
    </section>

    <!-- ── Competencies ── -->
    <section class="section section-surface" id="competencies">
      <div class="container">
        <header class="section-header">
          <p class="section-label">Core Competencies</p>
          <h2 class="section-title">Structured technical and leadership capabilities</h2>
          <p class="section-subtitle">
            Organized by discipline without arbitrary proficiency percentages &mdash; aligned directly with my CV.
          </p>
        </header>

        <div class="skills-grid">
          ${skillsHtml}
        </div>
      </div>
    </section>

    <!-- ── Projects ── -->
    <section class="section" id="projects">
      <div class="container">
        <header class="section-header">
          <p class="section-label">Technical Projects</p>
          <h2 class="section-title">Applied machine learning, web security, and systems work</h2>
          <p class="section-subtitle">
            Each entry links to its public GitHub repository with verified technologies and scope.
          </p>
        </header>

        <div class="projects-grid">
          ${projectsHtml}
        </div>
      </div>
    </section>

    <!-- ── Experience & Leadership ── -->
    <section class="section section-surface" id="experience">
      <div class="container">
        <header class="section-header">
          <p class="section-label">Experience &amp; Leadership</p>
          <h2 class="section-title">Formal governance and community engagement</h2>
          <p class="section-subtitle">
            Distinguishing executive appointments from three-year community work and event volunteering.
          </p>
        </header>

        <div class="experience-grid">
          <div>
            <h3 class="sub-heading">Formal Appointments</h3>
            ${formalHtml}
          </div>

          <div>
            <h3 class="sub-heading">Volunteering &amp; Community Experience</h3>
            ${volunteerHtml}
          </div>
        </div>
      </div>
    </section>

    <!-- ── Credentials ── -->
    <section class="section" id="credentials">
      <div class="container">
        <header class="section-header">
          <p class="section-label">Certifications &amp; Training</p>
          <h2 class="section-title">14 consolidated credentials (reverse chronological)</h2>
          <p class="section-subtitle">
            Preserving exact issuing organizations and credential distinctions between training completions, attendance,
            participation, volunteer service, and formal appointment.
          </p>
        </header>

        <div class="filter-bar" role="group" aria-label="Filter credentials by category">
          <button type="button" class="filter-btn" data-cred-filter="all" aria-pressed="true">All (${counts.all})</button>
          <button type="button" class="filter-btn" data-cred-filter="training" aria-pressed="false">Training (${counts.training})</button>
          <button type="button" class="filter-btn" data-cred-filter="programme" aria-pressed="false">Programmes (${counts.programme})</button>
          <button type="button" class="filter-btn" data-cred-filter="event" aria-pressed="false">Summits &amp; Workshops (${counts.event})</button>
          <button type="button" class="filter-btn" data-cred-filter="leadership" aria-pressed="false">Appointments &amp; Service (${counts.leadership})</button>
        </div>

        <ol class="credentials-list">
          ${credentialsHtml}
        </ol>
        <p class="cred-note">
          Training completions are not represented as vendor certification exams. All entries match the CV document.
        </p>
      </div>
    </section>

    <!-- ── Digital Services & Entrepreneurship (Digital$Money) ── -->
    <section class="section section-surface" id="services">
      <div class="container">
        <header class="section-header">
          <div class="services-brand-strip">
            <span class="services-brand-name">${esc(servicesMeta.brandName)}</span>
            <span class="services-brand-sep" aria-hidden="true">&middot;</span>
            <span>${esc(servicesMeta.brandTagline)}</span>
          </div>
          <h2 class="section-title">${esc(servicesMeta.sectionTitle)}</h2>
          <p class="section-subtitle">
            ${esc(servicesMeta.sectionSubtitle)}
          </p>
        </header>

        <div class="services-grid">
          ${servicesHtml}
        </div>

        <div class="services-info-bar" aria-label="Digital$Money service information">
          <div>
            <span class="info-item-label">Business Brand</span>
            <p class="info-item-value">${esc(servicesMeta.brandName)} &mdash; student &amp; digital support</p>
          </div>
          <div>
            <span class="info-item-label">Service Area</span>
            <p class="info-item-value">${esc(servicesMeta.serviceArea)}</p>
          </div>
          <div>
            <span class="info-item-label">Availability</span>
            <p class="info-item-value">${esc(servicesMeta.availability)}</p>
          </div>
          <div>
            <span class="info-item-label">WhatsApp Enquiries</span>
            <p class="info-item-value">
              <a href="${esc(whatsappGeneralUrl)}" target="_blank" rel="noopener noreferrer">${esc(
                servicesMeta.phoneDisplay
              )}</a>
              &nbsp;&middot;&nbsp;
              <a href="#contact">All contact options</a>
            </p>
          </div>
        </div>
      </div>
    </section>

    <!-- ── Dedicated Curriculum Vitae Section ── -->
    <section class="section" id="cv">
      <div class="container">
        <header class="section-header">
          <p class="section-label">Curriculum Vitae</p>
          <h2 class="section-title">Download or preview my latest CV</h2>
        </header>

        <div class="cv-showcase">
          <div>
            <h3 class="cv-showcase-title">ATS-Friendly Graduate CV (Photograph-Free)</h3>
            <p class="cv-showcase-copy">
              Built as a separate single-column document so my portfolio portrait never leaks into the downloaded PDF
              or print output. Downloads directly from this site with zero third-party redirects, and updates
              automatically whenever a newer version of the PDF is published.
            </p>

            <ul class="cv-spec-list">
              <li>2 A4 pages</li>
              <li>Selectable vector text</li>
              <li>10 clickable links</li>
              <li>Zero profile photograph</li>
            </ul>

            <div class="cv-action-group">
              <a href="${esc(cvData.meta.pdfFilename)}" download="${esc(cvData.meta.pdfFilename)}" class="btn btn-cyan btn-lg">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                  <polyline points="7 10 12 15 17 10"></polyline>
                  <line x1="12" y1="15" x2="12" y2="3"></line>
                </svg>
                Download CV
              </a>
              <a href="cv.html" class="btn btn-navy btn-lg">Preview CV</a>
              <a href="${emailInquiryHref}" class="btn btn-outline btn-lg">Email Me</a>
            </div>

            <p class="cv-file-note">
              File: <code>${esc(cvData.meta.pdfFilename)}</code> &middot;
              <span id="cvPdfSize">${esc(pdfSizeKb)}</span> &middot;
              Updated ${esc(cvData.meta.lastUpdated)}
            </p>
          </div>

          <div class="cv-mini-sheet" aria-hidden="true">
            <div class="cv-mini-doc">
              <div class="cv-mini-name">${esc(cvData.profile.fullName)}</div>
              <div class="cv-mini-role">Computer Science Graduate &middot; Networking &middot; Cybersecurity &middot; AI/ML</div>
              <ul class="cv-mini-outline">
                <li><strong>Professional Summary</strong><span>Class of 2026</span></li>
                <li><strong>Education</strong><span>B.Sc. (2nd Class Lower)</span></li>
                <li><strong>Technical Competencies</strong><span>${cvData.skills.length} categories</span></li>
                <li><strong>Technical Projects</strong><span>${cvData.projects.length} repos</span></li>
                <li><strong>Leadership &amp; Experience</strong><span>2024&ndash;2027</span></li>
                <li><strong>Credentials</strong><span>${cvData.credentials.length} entries</span></li>
                <li><strong>Research Interests</strong><span>${cvData.interests.length} areas</span></li>
              </ul>
            </div>
            <div class="cv-mini-footer">
              <span>No photograph included</span>
              <span>A4 Print &amp; PDF</span>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- ── Contact ── -->
    <section class="section section-surface" id="contact">
      <div class="container">
        <header class="section-header">
          <p class="section-label">Contact</p>
          <h2 class="section-title">Get in touch</h2>
          <p class="section-subtitle">
            Open to graduate roles, research opportunities, technology fellowships, and collaborations in networking,
            cybersecurity, AI/ML, and IT support &mdash; as well as direct ${esc(
              servicesMeta.brandName
            )} service enquiries.
          </p>
        </header>

        <div class="contact-grid">
          <a href="${emailHref}" class="contact-card">
            <span class="contact-label">Email</span>
            <span class="contact-value">umarimran274@gmail.com</span>
            <span class="contact-card-action">Open email composer &rarr;</span>
          </a>
          <a href="${esc(whatsappGeneralUrl)}" target="_blank" rel="noopener noreferrer" class="contact-card">
            <span class="contact-label">WhatsApp (${esc(servicesMeta.brandName)})</span>
            <span class="contact-value">${esc(servicesMeta.phoneDisplay)}</span>
          </a>
          <a href="${esc(phone.href)}" class="contact-card">
            <span class="contact-label">Telephone</span>
            <span class="contact-value">${esc(phone.label)}</span>
          </a>
          <a href="${esc(linkedin.href)}" target="_blank" rel="noopener noreferrer" class="contact-card">
            <span class="contact-label">LinkedIn</span>
            <span class="contact-value">${esc(linkedin.label)}</span>
          </a>
          <a href="${esc(github.href)}" target="_blank" rel="noopener noreferrer" class="contact-card">
            <span class="contact-label">GitHub</span>
            <span class="contact-value">${esc(github.label)}</span>
          </a>
          <a href="${esc(portfolio.href)}" target="_blank" rel="noopener noreferrer" class="contact-card">
            <span class="contact-label">Portfolio</span>
            <span class="contact-value">${esc(portfolio.label)}</span>
          </a>
        </div>

        <div class="contact-cta-bar">
          <p><strong>Interested in working together or requesting a service?</strong> Send a message directly through the portfolio, reach out on WhatsApp, or grab my latest CV.</p>
          <div class="contact-cta-actions">
            <a href="${emailInquiryHref}" class="btn btn-cyan">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
                <polyline points="22,6 12,13 2,6"></polyline>
              </svg>
              Contact Me
            </a>
            <a href="${esc(whatsappGeneralUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline-light">WhatsApp ${esc(
              servicesMeta.phoneDisplay
            )}</a>
            <a href="${esc(cvData.meta.pdfFilename)}" download="${esc(cvData.meta.pdfFilename)}" class="btn btn-outline-light">Download CV (PDF)</a>
          </div>
        </div>
      </div>
    </section>
  </main>

  <!-- ── Footer ── -->
  <footer class="site-footer">
    <div class="container">
      <div class="footer-inner">
        <div>
          <p class="footer-brand">${esc(cvData.profile.fullName)}</p>
          <p class="footer-sub">Computer Science Graduate &middot; ${esc(servicesMeta.brandName)} &middot; ${esc(cvData.profile.location)}</p>
        </div>
        <nav class="footer-links" aria-label="Footer navigation">
          <a href="#services">Services</a>
          <a href="${esc(cvData.meta.pdfFilename)}" download="${esc(cvData.meta.pdfFilename)}">Download CV</a>
          <a href="cv.html">Preview CV</a>
          <a href="${emailHref}" class="footer-link-icon">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
              <polyline points="22,6 12,13 2,6"></polyline>
            </svg>
            Email
          </a>
          <a href="${esc(whatsappGeneralUrl)}" target="_blank" rel="noopener noreferrer">WhatsApp</a>
          <a href="${esc(linkedin.href)}" target="_blank" rel="noopener noreferrer">LinkedIn</a>
          <a href="${esc(github.href)}" target="_blank" rel="noopener noreferrer">GitHub</a>
        </nav>
      </div>
      <div class="footer-bottom">
        <span>&copy; 2026 ${esc(cvData.profile.fullName)}. All rights reserved.</span>
        <span>CV PDF kept separate from portfolio profile photograph &amp; business services.</span>
      </div>
    </div>
  </footer>

  <script src="assets/js/portfolio.js" defer></script>
</body>
</html>
`;

// Basic guardrail ensuring no outdated student terms or omitted CGPA leak into index.html
const forbidden = [
  /final-?year\s+student/i,
  /400\s*level/i,
  /expected\s+(?:graduation|2026)/i,
  /undergraduate\s+student/i,
  /3\.14/,
  /physical\s+delivery/i,
];
for (const regex of forbidden) {
  if (regex.test(html)) {
    throw new Error(`Portfolio validation failed: matched forbidden pattern ${regex}`);
  }
}

for (const svc of serviceCategories) {
  const expectedPrefix = `https://wa.me/${servicesMeta.whatsappDigits}?text=`;
  const url = buildWhatsAppUrl(svc.whatsappTopic);
  if (!url.startsWith(expectedPrefix) || !html.includes(esc(url))) {
    throw new Error(`Portfolio validation failed: missing WhatsApp enquiry link for ${svc.title}`);
  }
}

fs.writeFileSync(outPath, html, "utf8");
console.log(`Built index.html (${fs.statSync(outPath).size} bytes)`);
