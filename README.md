# Digital Ambition 2027 – Feedback Management System

**AI Horizon 2026 · Eastern Province AI Symposium & Innovation Competition**
*"New minds. New dawn. New possibilities."*

A full-stack application for collecting and analysing public feedback on the Digital Ambition 2027 roadmap. It has two portals that share one MySQL database:

| Portal | URL | Who | Login |
|---|---|---|---|
| **Audience portal** | `/` | Participants, on event tablets | None. Only paired tablets can submit. |
| **QR feedback** | `/q/<code>` (event QR code) | Participants, on their own phones | None. Works only while QR is switched on. |
| **Admin portal** | `/admin` | Organisers | Email and password |

## Features

**Audience portal (tablet-first, EN / தமிழ் / සිංහල)**
- Welcome → About you → questionnaire in 5 sections (15 questions) → review → submit → thank-you page with a reference number.
- The office-name field appears only for government participants. There are eight age bands, and no birth dates are collected.
- Privacy notice and consent. The minors process is configurable: *guardian consent* (default) or *not permitted*. The consent text version is stored with each record.
- You can switch language at any time without losing answers. Validation messages are friendly and in the selected language.
- Submissions are validated on the server inside a transaction. Each gets a unique reference (`DA27-XXX-XXX`), a timestamp and the tablet ID. Duplicates are prevented with an idempotency key, so a retry never creates a second record.
- An offline banner shows when the connection drops. A failed submit says clearly that it was **not** saved and offers a retry. Success is never shown without server confirmation.
- "Return to home", "Start over" and the idle timeout all wipe the participant's data from the tablet.

**QR feedback (participants' own phones)**
- One event QR code (download as PNG or print an A4 poster). Participants scan it and answer the same form on their phones.
- Organisers can switch it on or off, or replace the code so old posters stop working. Tablets are unaffected.
- Every response records its source (tablet or QR), with a Source filter on all analysis pages and a column in exports. See [docs/QR_FEEDBACK.md](docs/QR_FEEDBACK.md).

**Admin portal**
- Secure login: bcrypt hashes, rate limiting, encrypted session cookies, CSRF protection, password change, and no public registration.
- Dashboard with summary cards and charts, refreshed live (no page reload).
- All submissions: search, filters (category, age, language, office, tablet, rating, support, dates), sorting and pagination. Each record has a detail view with previous/next and PDF export.
- Analysis pages: overall analytics with a per-question explorer, public participants, government participants (office grouping and comparison, internal-only), age groups, and written feedback (verbatim, with keyword-based themes that are labelled as not AI).
- Comparisons show sample sizes and flag small groups, with a reminder that differences show association, not cause.
- Exports: submissions as Excel or CSV, institutions as Excel, and PDF reports (overall, public, government, age, written, individual) with AI Horizon branding.
- Tablet management with one-time pairing codes. Tablets get a secret token (only its hash is stored) and can be deactivated, re-paired or unpaired.
- Versioned question management: edits create a new questionnaire version once answers exist, so historical answers keep their original wording.
- Settings: open/close submissions, minors policy, consent version, timeouts, and administrator accounts.

## Repository layout

```
backend/    Laravel 13 (PHP 8.3+) API, migrations, seeders, PDF/Excel exports, tests
frontend/   React 19 + TypeScript + Vite + Tailwind single-page app (both portals)
docs/       Installation, deployment, API, tablet provisioning, admin setup, testing
```

The frontend builds into `backend/public/app`, so production serves everything from one Laravel application on one domain.

## Quick start (development)

```bash
# Backend
cd backend
composer install
cp .env.example .env            # for local work set DB_CONNECTION=sqlite, FORCE_HTTPS=false, SESSION_SECURE_COOKIE=false
php artisan key:generate
php artisan migrate --seed      # imports the official questionnaire (no fake data, no admin)
php artisan admin:create        # interactive: creates the first organiser account
php artisan serve               # http://127.0.0.1:8000

# Frontend (second terminal)
cd frontend
npm install
npm run dev                     # http://localhost:5173 (proxies /api to :8000)
# or: npm run build             # outputs to backend/public/app, served by Laravel
```

Then open `/admin`, register a tablet under **Tablet Management**, and pair the tablet at `/device-setup`.

## Documentation

- [docs/INSTALLATION.md](docs/INSTALLATION.md): local setup in detail
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md): production server (nginx, HTTPS, MySQL, backups)
- [docs/ADMIN_SETUP.md](docs/ADMIN_SETUP.md): creating and managing organiser accounts
- [docs/TABLET_PROVISIONING.md](docs/TABLET_PROVISIONING.md): preparing event tablets
- [docs/QR_FEEDBACK.md](docs/QR_FEEDBACK.md): the event QR code for participants' own phones
- [docs/API.md](docs/API.md): HTTP API reference
- [docs/TESTING.md](docs/TESTING.md): automated tests and the acceptance checklist
- Translations: `frontend/src/audience/i18n/{en,ta,si}.ts` (interface) and `backend/resources/questionnaire/questionnaire.json` (questions and options)

## Important notes before the event

1. **Translations need native-speaker review.** The Tamil and Sinhala text was drafted during development and has not been checked by a qualified translator. Have it reviewed before public use. Interface text is in the i18n files; question text is in `questionnaire.json` and can also be edited in **Question Management**.
2. **Minors.** The default policy collects responses from under-18s only with a guardian's confirmation on the same screen. Confirm that this matches the organisers' approved process, or switch to *not permitted* in Settings.
3. **Office rankings.** Government office comparisons are for internal use. Do not publish office-level scores without authorisation.
4. **Branding.** The logo files in `frontend/src/assets/brand` and `backend/resources/brand` come from the official AI Horizon website. Replace them if the organisers supply print-quality originals.
