# Production deployment

This guide targets a single Linux server (for example Ubuntu 24.04) running nginx, PHP-FPM and MySQL. The frontend is built once and served by Laravel, so there is one domain and one application.

> **Before going live:** the application was developed and tested with SQLite. All queries are portable (no database-specific SQL), but run the test suite and a full rehearsal against your production MySQL before the event (see [TESTING.md](TESTING.md)).

## 1. Server packages

```bash
sudo apt install nginx mysql-server php8.3-fpm php8.3-cli php8.3-mysql php8.3-mbstring \
  php8.3-xml php8.3-zip php8.3-gd php8.3-intl php8.3-bcmath php8.3-curl unzip
# Composer: https://getcomposer.org/download/   Node.js 22 LTS (build only): https://nodejs.org
```

## 2. Database

```sql
CREATE DATABASE digital_ambition CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'digital_ambition'@'localhost' IDENTIFIED BY '<strong random password>';
GRANT ALL PRIVILEGES ON digital_ambition.* TO 'digital_ambition'@'localhost';
```

`utf8mb4` is required for Tamil and Sinhala text.

## 3. Application

```bash
sudo mkdir -p /var/www/feedback && sudo chown $USER: /var/www/feedback
# copy the repository to /var/www/feedback (git clone, rsync, …)

cd /var/www/feedback/frontend
npm ci
npm run build                     # writes ../backend/public/app

cd /var/www/feedback/backend
composer install --no-dev --optimize-autoloader
cp .env.example .env              # then edit: APP_URL, DB_*, TRUSTED_PROXIES
php artisan key:generate
php artisan migrate --seed --force   # schema + official questionnaire
php artisan admin:create          # first organiser account
php artisan config:cache && php artisan route:cache && php artisan view:cache

sudo chown -R www-data: storage bootstrap/cache
```

Production values in `.env` (already the defaults in `.env.example`):

| Setting | Value | Why |
|---|---|---|
| `APP_ENV` / `APP_DEBUG` | `production` / `false` | Never show stack traces to users |
| `APP_URL` | `https://your-domain` | Used for links, HTTPS redirection and the **event QR code** (set it before printing QR posters) |
| `FORCE_HTTPS` | `true` | Generated URLs use https |
| `SESSION_SECURE_COOKIE` | `true` | Admin cookie is sent only over HTTPS |
| `SESSION_SAME_SITE` | `strict` | CSRF hardening |
| `SESSION_ENCRYPT` | `true` | Session payload encrypted at rest |
| `TRUSTED_PROXIES` | `127.0.0.1` | Only if a proxy or load balancer sits in front |
| `APP_TIMEZONE` | `Asia/Colombo` | Timestamps and reports in local time |

## 4. nginx and HTTPS

```nginx
server {
    listen 80;
    server_name feedback.example.lk;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name feedback.example.lk;
    root /var/www/feedback/backend/public;
    index index.php;

    ssl_certificate     /etc/letsencrypt/live/feedback.example.lk/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/feedback.example.lk/privkey.pem;

    client_max_body_size 2m;

    # Built SPA assets are content-hashed: cache them for a long time.
    location /app/assets/ {
        expires 1y;
        add_header Cache-Control "public, immutable";
        try_files $uri =404;
    }

    location / {
        try_files $uri $uri/ /index.php?$query_string;
    }

    location ~ \.php$ {
        include snippets/fastcgi-php.conf;
        fastcgi_pass unix:/run/php/php8.3-fpm.sock;
        fastcgi_param SCRIPT_FILENAME $realpath_root$fastcgi_script_name;
    }

    location ~ /\.(?!well-known) { deny all; }
}
```

Get a certificate with `sudo certbot --nginx -d feedback.example.lk`. The application adds its own security headers: Content-Security-Policy, HSTS (over HTTPS), `X-Frame-Options: DENY`, `nosniff`, and `no-store` on API responses.

**Offline-capable venue network?** If the tablets reach the server over a local network without internet access, you still need HTTPS. Use a certificate for a real domain that resolves to the local server, or an internal CA installed on the tablets. Do not run the event over plain HTTP.

## 5. Scheduler and backups

The scheduler runs `db:backup` every hour. It writes compressed dumps to `storage/app/backups` and keeps the latest 48.

```cron
# crontab -u www-data -e
* * * * * cd /var/www/feedback/backend && php artisan schedule:run >> /dev/null 2>&1
```

`db:backup` uses `mysqldump --single-transaction`, which must be installed on the server. Run `php artisan db:backup` once by hand to confirm it works. **Copy backups off the server** (for example with rsync to another machine) during the event, and test a restore:

```bash
gunzip -c storage/app/backups/feedback-<timestamp>.sql.gz | mysql -u digital_ambition -p digital_ambition
```

## 6. Capacity

Each submission is a single short transaction, and dashboard updates poll a lightweight endpoint every 6 seconds. A small VPS (2 vCPU, 2–4 GB RAM) handles dozens of tablets comfortably. Rate limits are:

| Limit | Value |
|---|---|
| Per tablet, public API | 240 requests/min |
| Per tablet, submissions | 20/min |
| QR phones, submissions | 30/min per network address, 300/min overall |
| Pairing attempts per IP | 10/min |
| Admin login per IP | 20/min, plus 5 failures per email+IP → 5-minute lock |
| Admin API per user | 600/min |

If several tablets share one public IP through NAT, this does not matter: public limits are keyed by device token, not IP.

## 7. Updating

```bash
cd /var/www/feedback/frontend && npm ci && npm run build
cd ../backend && composer install --no-dev --optimize-autoloader
php artisan migrate --force
php artisan config:cache && php artisan route:cache && php artisan view:cache
sudo systemctl reload php8.3-fpm
```

Tablets keep running the frontend version they loaded. After an update, reload each tablet's welcome screen between participants. Avoid deploying during the event if possible.

## 8. Checklist before the event

- [ ] HTTPS works, and `http://` redirects to `https://`
- [ ] `APP_DEBUG=false`
- [ ] First administrator created; test account (if any) removed
- [ ] Translations reviewed by native speakers
- [ ] Minors policy and consent text version confirmed with organisers
- [ ] All tablets paired, in kiosk mode, and tested
- [ ] Backups running and copied off-server; restore tested
- [ ] Full rehearsal done on the production stack (MySQL)
