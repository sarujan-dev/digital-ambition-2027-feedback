# Testing

There are three layers: backend feature tests, an end-to-end browser acceptance test, and a manual checklist for the event rehearsal.

## 1. Backend feature tests (PHPUnit)

```bash
cd backend
php artisan test
```

These run against an in-memory SQLite database, so your data is never touched. There are 31 tests (about 370 assertions):

- **AudienceSubmissionTest (12):** unpaired tablets refused; trilingual questionnaire; transactional storage with snapshots; government office rules (and clearing for public participants); every age band and language; minors policy (guardian consent / not permitted); server-side answer validation; idempotent retries; two tablets submitting independently; disabled tablet and closed portal; single-use pairing codes and token revocation; no cookies on the audience API.
- **QrFeedbackTest (7):** QR off by default and admin-only; phone submission stored as source "qr" without a tablet; several responses per phone with idempotent retries; disabled and replaced codes refused; closed collection applies to QR; tablets unaffected, with tablet/QR split in analytics, filters and CSV; a QR request cannot reuse a tablet's submission ID.
- **AdminPortalTest (12):** protected routes; login, logout and rate limiting; password change; analytics matching database records; comparisons with sample sizes; search, filters and detail view; Excel/CSV/PDF exports; CSV formula-injection protection; written feedback search and themes; questionnaire versioning that preserves history; tablet management; settings and admin accounts.

To run them against MySQL as well (recommended before deployment), point the test environment at a **separate, empty** database:

```bash
DB_CONNECTION=mysql DB_DATABASE=digital_ambition_test DB_USERNAME=… DB_PASSWORD=… php artisan test
```

## 2. End-to-end acceptance test (Playwright)

`e2e/acceptance.mjs` drives real browsers: one admin and two tablets at 1024×1366. It runs 45 checks covering the acceptance criteria below.

> It registers tablets and submits test feedback. **Run it only against a fresh, non-production database.** Its count checks assume the database starts with no submissions or tablets.

```bash
# 1. Fresh test database with one test administrator
cd backend
php artisan migrate:fresh --seed
php artisan admin:create --name="Test Organiser" --email=organiser@example.test
php artisan serve

# 2. Built frontend served by Laravel
cd ../frontend && npm run build

# 3. Run the test
cd ../e2e
npm install && npx playwright install chromium
E2E_ADMIN_EMAIL=organiser@example.test E2E_ADMIN_PASSWORD='<the password you chose>' npm test
```

Screenshots are written to `e2e/shots/` and downloaded exports to `e2e/downloads/`.

## 3. Acceptance criteria

| # | Criterion | How it is verified |
|---|---|---|
| 1 | Audience portal opens on tablets without login | E2E (two tablets) |
| 2 | Logo and branding displayed | E2E screenshots and manual check |
| 3 | Public participants are not asked for an office | E2E |
| 4 | Government participants see the office field | E2E |
| 5 | Office name required for government participants | E2E + PHPUnit |
| 6 | Age category is required; no birth date is collected | E2E + PHPUnit |
| 7 | Questionnaire available in English, Tamil and Sinhala | E2E (Tamil and Sinhala runs, language switch keeps answers) |
| 8 | Required questions enforced | E2E + PHPUnit |
| 9 | Submission saved to the database | E2E + PHPUnit |
| 10 | Unique reference number | E2E + PHPUnit |
| 11 | Thank-you page shown without personal details | E2E |
| 12 | "Return to Home" clears all data | E2E (next participant sees an empty form) |
| 13 | Admin login works; wrong passwords rejected | E2E + PHPUnit |
| 14 | All submissions listed | E2E |
| 15 | Individual response viewable | E2E |
| 16–19 | Filters: public, government, age, office | E2E + PHPUnit |
| 20 | Analysis pages and charts render | E2E (no JS errors) |
| 21 | Dashboard figures match the database | E2E (API vs. known submissions) |
| 22 | Excel and CSV exports | E2E + PHPUnit |
| 23 | PDF reports | E2E (all report types) + PHPUnit |
| 24 | Editing questions does not alter historical answers | E2E + PHPUnit |
| 25 | Tablet management (register, pair, deactivate) | E2E |
| 26 | Logout; admin pages and API protected | E2E + PHPUnit |
| 27 | Multiple tablets submit at the same time | E2E (simultaneous submit) |
| 28 | No submission lost under concurrent use | E2E |
| 29 | Previous participant's answers not reachable | E2E (URL navigation after reset) |
| 30 | Dashboard updates live | E2E (new submission appears without reload) |
| 31 | Duplicate submissions prevented | E2E (concurrent identical requests) + PHPUnit |
| 32 | Network failure: clear warning, retry, no false success | E2E (tablet taken offline during submit) |

## 4. Manual rehearsal checklist (on the production stack)

- [ ] Every tablet: pair, complete a response in each language, check the thank-you page and the return to welcome
- [ ] Turn Wi-Fi off mid-questionnaire: offline banner appears; submit fails clearly; retry works after reconnecting
- [ ] Leave a tablet idle: warning, then reset to welcome
- [ ] Under-18 flow (7–13, and 14–20 answering "under 18") requires guardian confirmation
- [ ] Deactivate a tablet in the admin portal: it shows "unavailable" within seconds
- [ ] Download every export; open the Excel files and PDFs and check that Tamil/Sinhala text and the logo render
- [ ] Have native speakers read every Tamil and Sinhala screen
- [ ] Confirm backups are being written and copied off the server

## Known limitations

- **PDF fonts.** PDFs use Noto Sans for Latin text, FreeSerif for Tamil and Kaputa for Sinhala (bundled with mPDF). The Noto Tamil/Sinhala fonts used on screen cannot be embedded by mPDF. Tamil and Sinhala in PDFs are legible but look different from the web portal, and participant text in those scripts is not bolded (the bundled bold font lacks the glyphs). Check printed reports with a native speaker.
- **Offline submissions** are deliberately **not** queued on the tablet. A response is saved only when the server confirms it.
