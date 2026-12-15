# HTTP API reference

All endpoints live under `/api` and exchange JSON. Send `Accept: application/json` on every request. Timestamps are ISO 8601 in `Asia/Colombo` time.

Errors use standard status codes:

| Status | Meaning | Body |
|---|---|---|
| 401 | Not signed in, or tablet not paired | `{ "message", "code"? }` |
| 403 | Tablet disabled or collection closed | `{ "code": "device_disabled" \| "closed", "message" }` |
| 419 | CSRF token missing or expired (admin) | Fetch `/api/admin/csrf` and retry |
| 422 | Validation error | `{ "message", "errors": { "field.path": ["…"] } }` |
| 429 | Rate limit exceeded | `Retry-After` header |

---

## Public API (audience tablets)

There are no cookies or sessions. A paired tablet authenticates with the header `X-Device-Token: <token>`. A participant's phone that scanned the event QR code sends `X-QR-Token: <token from the QR link>` instead; this is accepted only while QR feedback is switched on. If both headers are sent, the device token wins.

### `GET /api/public/health`
Connectivity check for the offline banner. Response: `{ "ok": true, "time": "…" }`

### `GET /api/public/device`
Status of the calling tablet. Token optional.

```json
{ "status": "ready" | "closed" | "disabled" | "not_registered",
  "device_code": "TAB-01", "device_name": "Tablet 01 – Main hall" }
```

### `POST /api/public/device/pair`
Exchanges a one-time pairing code for a device token. Limited to 10 per minute per IP.

Request: `{ "pairing_code": "7KQM-3XHP" }`
Response: `{ "device_token": "<64 chars>", "device_code": "TAB-01", "device_name": "…" }`. A used, expired or unknown code returns 422.

### `GET /api/public/qr`
Status of the scanned QR code (send `X-QR-Token`).

`{ "status": "ready" | "closed" | "qr_disabled" | "qr_invalid" }`

### `GET /api/public/questionnaire` (token required)
The active questionnaire in all three languages, plus portal settings.

```json
{ "questionnaire": { "version_id": 1, "version_number": 1,
    "sections": [ { "key": "A", "title": { "en": "…", "ta": "…", "si": "…" },
      "questions": [ { "key": "challenges", "type": "multiple", "required": true,
        "text": { "en": "…", "ta": "…", "si": "…" },
        "options": [ { "value": "paper_based", "label": { … }, "is_other": false } ] } ] } ] },
  "settings": { "minor_policy": "guardian_consent", "consent_text_version": "2026-12-v1",
                "success_auto_reset_seconds": 90, "idle_reset_minutes": 10 } }
```

Question types: `single`, `multiple`, `dropdown`, `rating` (1–5), `text`, `textarea`.

### `POST /api/public/submissions` (token required)
Limited to 20 per minute per tablet. QR phones are limited to 30 per minute per network address and 300 per minute overall. With a QR token, a disabled QR returns 403 `qr_disabled`, and an old or unknown code returns 401 `qr_invalid`.

```json
{
  "client_submission_id": "1f0c…-uuid",
  "questionnaire_version_id": 1,
  "participant": {
    "full_name": "Kavitha Rajan",
    "participant_category": "public" | "government",
    "government_office": "Zonal Education Office, Trincomalee",
    "age_category": "under_7" | "7_13" | "14_20" | "21_30" | "31_40" | "41_50" | "51_60" | "above_60",
    "under_18": true,
    "preferred_language": "en" | "ta" | "si"
  },
  "consent": { "participant": true, "guardian": true, "consent_text_version": "2026-12-v1" },
  "answers": {
    "overall_rating": { "value": "4" },
    "challenges": { "value": ["paper_based", "other"], "other_text": "Land registry delays" },
    "main_recommendation": { "value": "Train staff first." }
  }
}
```

Field rules:
- `government_office` is required for `government` participants and ignored otherwise.
- `under_18` is required only for `14_20`.
- `consent.guardian` is required when the participant is a minor and the minors policy is `guardian_consent`. If the policy is `not_permitted`, minors are rejected with 422.

Validation:
- Names allow any script but no control characters or `<` `>`; whitespace is collapsed.
- Choice values must exist in the submitted questionnaire version.
- Limits: `text` 500 characters, `textarea` 5,000, `other_text` 500.
- Required questions must be answered.

**Idempotency.** `client_submission_id` is a UUID generated once per participant. Resending the same ID from the same tablet returns the original record with `"duplicate": true` (status 200) instead of creating a second one. The same ID from a different tablet returns 422.

Response `201`: `{ "reference_number": "DA27-7KQ-M3X", "submitted_at": "…", "duplicate": false }`

---

## Admin API

Admins authenticate with a session cookie and CSRF token:
1. `GET /api/admin/csrf` sets the `XSRF-TOKEN` cookie.
2. Send it back as the `X-XSRF-TOKEN` header on POST/PUT/DELETE (Axios does this automatically).
3. `POST /api/admin/login` with `{ "email", "password" }`. Failures return 422; too many return 429.

All other admin endpoints require a signed-in session (otherwise 401) and are limited to 600 requests/min.

### Account

| Method & path | Purpose |
|---|---|
| `GET /api/admin/me` | Current administrator |
| `POST /api/admin/logout` | End the session |
| `PUT /api/admin/password` | `{ current_password, password, password_confirmation }` |

### Common filters
Analytics, submissions, written-feedback and export endpoints accept these query parameters (lists are comma-separated):

`category` (public,government) · `age` (age keys) · `language` (en,ta,si) · `channel` (tablet,qr) · `rating` (1–5) · `support` (option values) · `office` (name; spelling variants are grouped) · `tablet` (id) · `from`, `to` (YYYY-MM-DD)

### Analytics

| Method & path | Purpose |
|---|---|
| `GET /api/admin/pulse` | `{ count, last_id }`, a cheap change signal polled every 6 s for live updates |
| `GET /api/admin/analytics` | Summary cards, distributions, timeline and recent submissions |
| `GET /api/admin/analytics/compare?dimension=category\|age\|language\|office` | Group comparison with sample sizes; groups below n = 10 are flagged |
| `GET /api/admin/analytics/offices` | Government offices with grouped spelling variants |
| `GET /api/admin/analytics/questions` | Question list for the explorer |
| `GET /api/admin/analytics/questions/{key}` | Distribution for one question (choices, ratings, "Other" texts) |
| `GET /api/admin/meta` | Labels for categories, ages, languages and tablets |

### Submissions

| Method & path | Purpose |
|---|---|
| `GET /api/admin/submissions` | Paginated list. Adds `search` (name, reference, office), `sort=newest\|oldest`, `page`, `per_page` (10–100) to the filters |
| `GET /api/admin/submissions/lookup?reference=DA27-…` | Find by reference |
| `GET /api/admin/submissions/{id}` | Full record with answers as shown at submission time, plus previous/next ids |
| `GET /api/admin/submissions/{id}/pdf` | Individual PDF |

### Written feedback

| Method & path | Purpose |
|---|---|
| `GET /api/admin/written-feedback?question=&search=&theme=&page=` | Verbatim written answers (paginated), plus the common filters |
| `GET /api/admin/written-feedback/themes` | Keyword themes, frequent terms and repeated suggestions. Computed locally; no data is sent to external services |

### Exports

| Method & path | Output |
|---|---|
| `GET /api/admin/exports/submissions.csv` | UTF-8 CSV with BOM, one row per submission (formula-injection safe) |
| `GET /api/admin/exports/submissions.xlsx` | Excel: submissions sheet and an "About" sheet |
| `GET /api/admin/exports/institutions.xlsx` | Government office summary (internal) |
| `GET /api/admin/reports/{type}.pdf` | `type` = `overall`, `public`, `government`, `age`, `written` |

### Questionnaire management

| Method & path | Purpose |
|---|---|
| `GET /api/admin/questionnaire` | Active version with sections, questions, options and version history |
| `GET /api/admin/questionnaire/versions/{id}` | A specific (historical) version |
| `POST /api/admin/questions` | Add a question |
| `PUT /api/admin/questions/{id}` | Edit wording, options, required or active |
| `POST /api/admin/questions/{id}/move` | `{ "direction": "up" \| "down" }` |
| `DELETE /api/admin/questions/{id}` | Remove from the questionnaire |
| `PUT /api/admin/sections/{id}` | Edit section title or description |

If the active version already has submissions, any change is applied to a **new version**. The response then includes `new_version: true`. Previous versions and their answers are never modified. A question's type cannot change once created (422). Choice questions need at least 2 options, and rating questions exactly 5.

### Tablets

| Method & path | Purpose |
|---|---|
| `GET /api/admin/tablets` | List with status, last seen and submission counts |
| `POST /api/admin/tablets` | `{ device_code, device_name }` → returns a one-time `pairing_code` |
| `PUT /api/admin/tablets/{id}` | Rename, or set `active` |
| `POST /api/admin/tablets/{id}/pairing-code` | New pairing code; revokes the current token |
| `POST /api/admin/tablets/{id}/unpair` | Revoke the token |
| `DELETE /api/admin/tablets/{id}` | Only if the tablet has no submissions (otherwise 422) |

### QR feedback

| Method & path | Purpose |
|---|---|
| `GET /api/admin/qr` | `{ enabled, submissions_open, url, submissions }`. `url` is built from `APP_URL` and is `null` until QR is first switched on |
| `PUT /api/admin/qr` | `{ "enabled": true \| false }`. Switching on for the first time creates the token |
| `POST /api/admin/qr/regenerate` | New token: all earlier QR codes stop working |

The analytics summary includes `via_tablet` and `via_qr`. Submission list, detail and recent items include `channel` (`tablet` \| `qr`).

### Settings and administrators

| Method & path | Purpose |
|---|---|
| `GET /api/admin/settings` | Current settings |
| `PUT /api/admin/settings` | Any of: `submissions_open` (bool), `minor_policy` (`guardian_consent` \| `not_permitted`), `consent_text_version`, `success_auto_reset_seconds` (0–600), `idle_reset_minutes` (0–120) |
| `GET /api/admin/admins` | List organiser accounts |
| `POST /api/admin/admins` | `{ name, email, password }` |
| `DELETE /api/admin/admins/{id}` | Not yourself, and not the last one |
