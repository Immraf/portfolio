# Umar Imran Bin — Portfolio & Standalone CV

Personal portfolio website and standalone, photograph-free ATS-friendly CV for **Umar Imran Bin** (B.Sc. Computer Science, Class of 2026).

## Architecture

- **`index.html`** — Redesigned portfolio homepage featuring the profile photograph (`assets/images/avatar.jpg`), projects, competencies, leadership, 14 consolidated credentials, direct `mailto:` contact links, a **Download CV (`Umar_Imran_Bin_CV.pdf`)** button, and a separate **Preview CV (`cv.html`)** link.
- **`cv.html`** — Dedicated, photograph-free web preview of the CV.
- **`Umar_Imran_Bin_CV.pdf`** — Two-page, single-column, ATS-friendly, selectable-text PDF generated without any profile photograph.
- **`cv/cv-data.js`** — Reusable structured CV data (single source of truth for the CV preview, PDF, and portfolio).
- **`cv/services-data.js`** — Separate reusable module for **Digital Services & Entrepreneurship (`Digital$Money`)** displayed only on the portfolio homepage (never included in the CV PDF).
- **`cv/cv-template.js`** — Pure, photograph-free CV renderer.
- **`cv/cv.css`** — Dedicated CV preview & A4 print stylesheet.
- **`cv/build-pdf.mjs`** — Generates `cv.html` and `Umar_Imran_Bin_CV.pdf` (with automated checks preventing `<img>`, `avatar.*`, outdated student references, or omitted CGPA from leaking in).
- **`cv/build-portfolio.mjs`** — Generates `index.html` from `cv/cv-data.js` and `cv/services-data.js` so the portfolio stays synchronized.
- **`assets/css/portfolio.css`**, **`assets/js/portfolio.js`**, & **`assets/images/services/`** — Portfolio styling, lightweight interactions, and bespoke editorial service illustrations.

## Profile Photograph Separation

`avatar.jpg` and `assets/images/avatar.jpg` are used **only** on the portfolio homepage (`index.html`). They are intentionally excluded from `cv/cv-data.js`, `cv/cv-template.js`, `cv.html`, and `Umar_Imran_Bin_CV.pdf`.

## Updating the CV

### Option 1: Edit the structured data (recommended)
Edit `cv/cv-data.js`, then run:

```bash
node cv/build-pdf.mjs
node cv/build-portfolio.mjs
```

### Option 2: Upload a newer PDF directly
Replace `Umar_Imran_Bin_CV.pdf` at the repository root with your newer PDF keeping the same filename. Every **Download CV** button on the site links directly to `./Umar_Imran_Bin_CV.pdf` with no external redirects and reads its updated file size automatically.
