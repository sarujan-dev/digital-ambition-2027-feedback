# Installation (local development)

## Requirements

| Component | Version | Notes |
|---|---|---|
| PHP | 8.3 or newer | Extensions: `pdo_mysql` (or `pdo_sqlite` for local use), `mbstring`, `gd`, `zip`, `xml`, `intl`, `fileinfo`, `bcmath` |
| Composer | 2.x | |
| Node.js | 20.19+ or 22.12+ | Required by Vite 8 |
| MySQL | 8.0+ (or MariaDB 10.6+) | Production database. SQLite works for local development and the test suite. |

## 1. Backend

```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
```

Edit `.env` for local development:

```dotenv
APP_ENV=local
APP_DEBUG=true
APP_URL=http://127.0.0.1:8000
FORCE_HTTPS=false
SESSION_SECURE_COOKIE=false   # cookies must work over plain http locally

# Either MySQL…
DB_CONNECTION=mysql
DB_DATABASE=digital_ambition
DB_USERNAME=…
DB_PASSWORD=…

# …or SQLite (simplest locally)
# DB_CONNECTION=sqlite         # uses database/database.sqlite
# CACHE_STORE=file
```

For SQLite, create the file with `touch database/database.sqlite`.

Create the schema and import the official questionnaire (version 1, all three languages):

```bash
php artisan migrate --seed
```

The seeder creates **no** administrator and **no** sample submissions. Create the first organiser account (see [ADMIN_SETUP.md](ADMIN_SETUP.md)):

```bash
php artisan admin:create
```

Start the API:

```bash
php artisan serve            # http://127.0.0.1:8000
```

## 2. Frontend

```bash
cd frontend
npm install
npm run dev                  # http://localhost:5173, proxies /api to 127.0.0.1:8000
```

To serve the built app from Laravel (as in production):

```bash
npm run build                # type-checks, then writes to backend/public/app
```

Laravel then serves the single-page app for every non-API URL, so `http://127.0.0.1:8000/` is the audience portal and `http://127.0.0.1:8000/admin` is the admin portal.

## 3. First run

1. Sign in at `/admin/login`.
2. Go to **Tablet Management → Register tablet** and note the one-time pairing code.
3. Open `/device-setup` in another browser (or on the tablet), enter the code and tap **Open participant welcome screen**.

See [TABLET_PROVISIONING.md](TABLET_PROVISIONING.md) for event preparation.

## Translation files

| What | Where |
|---|---|
| Audience interface text | `frontend/src/audience/i18n/en.ts`, `ta.ts`, `si.ts` (TypeScript enforces that every key exists in all three) |
| Questions, sections and options | `backend/resources/questionnaire/questionnaire.json` (imported by the seeder) and editable later in **Admin → Question Management** |

The Tamil and Sinhala translations must be reviewed by native speakers before the event.
