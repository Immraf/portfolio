/**
 * Pure, photograph-free, ATS-friendly single-column CV template renderer.
 *
 * Used by BOTH:
 * - The browser CV preview page (`cv.html`)
 * - The headless PDF generator (`cv/build-pdf.mjs`)
 *
 * By construction, this renderer contains NO <img> tags, NO avatar references,
 * NO icon fonts that corrupt ATS text extraction, and NO percentage skill bars.
 */

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeAttr(value) {
  return escapeHtml(value);
}

export function renderCvDocument(data) {
  const {
    profile,
    summary,
    education,
    skills,
    projects,
    leadership,
    volunteering,
    credentials,
    interests,
    meta,
  } = data;

  const contactItems = profile.contacts
    .map(
      (item) =>
        `<a class="cv-contact-link" href="${escapeAttr(item.href)}"${
          item.href.startsWith("http") ? ' target="_blank" rel="noopener noreferrer"' : ""
        }>${escapeHtml(item.label)}</a>`
    )
    .join('<span class="cv-contact-sep" aria-hidden="true">|</span>');

  const educationHtml = education
    .map(
      (edu) => `
      <article class="cv-entry">
        <div class="cv-entry-head">
          <div class="cv-entry-main">
            <h3 class="cv-entry-title">${escapeHtml(edu.degree)}${
              edu.classification ? ` &mdash; ${escapeHtml(edu.classification)}` : ""
            }</h3>
            <p class="cv-entry-subtitle">${escapeHtml(edu.institution)} &middot; ${escapeHtml(
              edu.faculty
            )}</p>
          </div>
          <div class="cv-entry-date">Graduated ${escapeHtml(edu.graduationYear)}</div>
        </div>
        ${
          edu.courseworkFocus
            ? `<p class="cv-entry-note"><strong>Core Areas:</strong> ${escapeHtml(
                edu.courseworkFocus
              )}</p>`
            : ""
        }
      </article>`
    )
    .join("");

  const skillsHtml = skills
    .map(
      (group) => `
      <div class="cv-skill-row">
        <span class="cv-skill-cat">${escapeHtml(group.category)}:</span>
        <span class="cv-skill-items">${escapeHtml(group.items.join(" · "))}</span>
      </div>`
    )
    .join("");

  const projectsHtml = projects
    .map(
      (proj) => `
      <article class="cv-project${proj.featured ? " cv-project-featured" : ""}">
        <div class="cv-entry-head">
          <div class="cv-entry-main">
            <h3 class="cv-entry-title">${escapeHtml(proj.title)}</h3>
            <p class="cv-project-meta">
              <a class="cv-inline-link" href="${escapeAttr(
                proj.repoUrl
              )}" target="_blank" rel="noopener noreferrer">${escapeHtml(proj.repoLabel)}</a>
              <span class="cv-meta-dot" aria-hidden="true">&middot;</span>
              <span class="cv-project-status">${escapeHtml(proj.status)}</span>
            </p>
          </div>
        </div>
        <p class="cv-project-summary">${escapeHtml(proj.summary)}</p>
        <ul class="cv-list">
          ${proj.highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join("")}
        </ul>
        <p class="cv-tech-line"><strong>Technologies:</strong> ${escapeHtml(
          proj.technologies.join(", ")
        )}</p>
      </article>`
    )
    .join("");

  const leadershipHtml = leadership
    .map(
      (item) => `
      <article class="cv-entry">
        <div class="cv-entry-head">
          <div class="cv-entry-main">
            <h3 class="cv-entry-title">${escapeHtml(item.role)} <span class="cv-role-tag">${escapeHtml(
              item.type
            )}</span></h3>
            <p class="cv-entry-subtitle">${escapeHtml(item.organization)}${
              item.location ? ` &middot; ${escapeHtml(item.location)}` : ""
            }</p>
          </div>
          <div class="cv-entry-date">${escapeHtml(item.dateRange)}</div>
        </div>
        <ul class="cv-list">
          ${item.highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join("")}
        </ul>
      </article>`
    )
    .join("");

  const volunteeringHtml = volunteering
    .map(
      (item) => `
      <article class="cv-entry cv-entry-compact">
        <div class="cv-entry-head">
          <div class="cv-entry-main">
            <h3 class="cv-entry-title">${escapeHtml(item.role)} &mdash; <span class="cv-org-normal">${escapeHtml(
              item.organization
            )}</span></h3>
          </div>
          <div class="cv-entry-date">${escapeHtml(item.dateRange)}</div>
        </div>
        <p class="cv-entry-note">${escapeHtml(item.description)}</p>
      </article>`
    )
    .join("");

  const credentialsHtml = credentials
    .map(
      (cred, idx) => `
      <li class="cv-cred-item">
        <div class="cv-cred-left">
          <span class="cv-cred-num">${idx + 1}.</span>
          <span class="cv-cred-body">
            <strong>${escapeHtml(cred.title)}</strong>
            <span class="cv-cred-issuer">&mdash; ${escapeHtml(cred.issuer)}</span>
            <span class="cv-cred-type">[${escapeHtml(cred.credentialType)}]</span>
          </span>
        </div>
        <span class="cv-cred-date">${escapeHtml(cred.date)}</span>
      </li>`
    )
    .join("");

  const interestsText = interests.map(escapeHtml).join(" &nbsp;&middot;&nbsp; ");

  return `<article class="cv-sheet" aria-label="Curriculum Vitae of ${escapeAttr(
    profile.fullName
  )}">
    <header class="cv-header">
      <div class="cv-name-row">
        <h1 class="cv-name">${escapeHtml(profile.fullName)}</h1>
      </div>
      <p class="cv-headline">${escapeHtml(profile.headline)}</p>
      <p class="cv-location">${escapeHtml(profile.location)}</p>
      <nav class="cv-contacts" aria-label="Contact links">
        ${contactItems}
      </nav>
    </header>

    <main class="cv-content">
      <section class="cv-section" id="summary">
        <h2 class="cv-section-title">Professional Summary</h2>
        <p class="cv-prose">${escapeHtml(summary)}</p>
      </section>

      <section class="cv-section" id="education">
        <h2 class="cv-section-title">Education</h2>
        ${educationHtml}
      </section>

      <section class="cv-section" id="competencies">
        <h2 class="cv-section-title">Core Technical Competencies</h2>
        <div class="cv-skills-list">
          ${skillsHtml}
        </div>
      </section>

      <section class="cv-section" id="projects">
        <h2 class="cv-section-title">Technical Projects</h2>
        ${projectsHtml}
      </section>

      <section class="cv-section" id="leadership">
        <h2 class="cv-section-title">Leadership &amp; Formal Appointments</h2>
        ${leadershipHtml}
      </section>

      <section class="cv-section" id="volunteering">
        <h2 class="cv-section-title">Volunteering &amp; Community Engagement</h2>
        ${volunteeringHtml}
      </section>

      <section class="cv-section" id="credentials">
        <h2 class="cv-section-title">Certifications, Training &amp; Professional Credentials</h2>
        <ol class="cv-cred-list">
          ${credentialsHtml}
        </ol>
        <p class="cv-cred-footnote">
          Credential distinctions (training completion, attendance, participation, volunteer service, and formal appointment) are preserved accurately as issued.
        </p>
      </section>

      <section class="cv-section cv-section-last" id="interests">
        <h2 class="cv-section-title">Research &amp; Professional Interests</h2>
        <p class="cv-prose cv-interests">${interestsText}</p>
      </section>
    </main>

    <footer class="cv-doc-footer">
      <span>${escapeHtml(profile.fullName)} &mdash; Curriculum Vitae</span>
      <span>Updated ${escapeHtml(meta.lastUpdated)}</span>
    </footer>
  </article>`;
}
