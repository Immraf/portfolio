# Umar Imran Bin — Portfolio & Standalone CV

Personal portfolio website and standalone, photograph-free ATS-friendly CV for **Umar Imran Bin** (B.Sc. Computer Science, Class of 2026).

## Architecture

- **`index.html`** — Redesigned portfolio homepage featuring the profile photograph (`assets/images/avatar.jpg`), projects, competencies, leadership, 14 consolidated credentials, **Digital$Money** services, a **Download CV (`Umar_Imran_Bin_CV.pdf`)** button, a separate **Preview CV (`cv.html`)** link, and internal **Email Me / Contact** routes pointing to `/contact`.
- **`contact.html`** — Dedicated Contact / Compose Email page (`/contact` and `/contact/email`) with a Gmail/Outlook-inspired interface, read-only locked recipient (`umarimran274@gmail.com`), sender email/name/subject/message fields, quick-subject templates, live character counter, accessible inline validation, loading/success/error states, and a secondary **Open in My Email App** (`mailto:`) fallback.
- **`api/contact.js`** — Secure Vercel serverless function (`POST /api/contact`) delivering messages via Resend (default), SendGrid, or Postmark using server-side environment variables only. Locks recipient to `umarimran274@gmail.com`, sets the visitor's validated address as `Reply-To`, protects against header injection, HTML injection, bots (honeypot + fill timing), CORS abuse, duplicate sends, and flooding (per-IP rate limiting with optional Upstash Redis REST backend).
- **`assets/css/contact.css`** & **`assets/js/contact.js`** — Composer styling and client-side interactions.
- **`scripts/dev-server.mjs`** — Zero-dependency local dev server mirroring Vercel clean URLs, `/contact/email` rewrite, and `/api/contact`.
- **`tests/contact-api.test.mjs`** — Automated test suite verifying validation, security guards, provider contracts, and zero leaked frontend secrets.
- **`vercel.json`**, **`.env.example`**, **`package.json`** — Deployment configuration and environment variable documentation.
- **`cv.html`** — Dedicated, photograph-free web preview of the CV (includes an `Email Me` link to `/contact` in its non-print toolbar).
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

## Local Development & Testing

1. Copy `.env.example` to `.env.local` and fill in your real provider credentials (never commit `.env.local`).
2. Run the local server (mirrors Vercel routes and `/api/contact`):
   ```bash
   npm run dev
   ```
3. Run the automated test suite:
   ```bash
   npm test
   ```

## Deploying to Vercel

1. Push the repository to GitHub (Vercel automatically detects `vercel.json` and `api/contact.js`).
2. In **Vercel → Project Settings → Environment Variables**, add:
   - `EMAIL_PROVIDER` = `resend` (or `sendgrid` / `postmark`)
   - `RESEND_API_KEY` = your real Resend API key (or matching provider secret)
   - `CONTACT_FROM_EMAIL` = your verified sender address (e.g. `Umar Portfolio <contact@yourdomain.com>`)
   - `CONTACT_RECIPIENT_EMAIL` = `umarimran274@gmail.com`
   - `ALLOWED_ORIGINS` = `https://portfolio-73ea.vercel.app` (comma-separated if you attach a custom domain)
   - *(Optional, recommended for production)* `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` for distributed rate limiting across serverless cold starts.
3. Redeploy so the environment variables take effect, then send a test email from `https://portfolio-73ea.vercel.app/contact` and verify delivery in `umarimran274@gmail.com`.

## Updating the CV

### Option 1: Edit the structured data (recommended)
Edit `cv/cv-data.js`, then run:

```bash
node cv/build-pdf.mjs
node cv/build-portfolio.mjs
```

### Option 2: Upload a newer PDF directly
Replace `Umar_Imran_Bin_CV.pdf` at the repository root with your newer PDF keeping the same filename. Every **Download CV** button on the site links directly to `./Umar_Imran_Bin_CV.pdf` with no external redirects and reads its updated file size automatically.
