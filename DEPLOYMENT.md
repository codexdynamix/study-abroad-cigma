# Deploying Study Abroad (PHP 8.1+ & MySQL 8.0+)

This repository uses a **standalone PHP 8.1+ and MySQL 8.0+ backend** (`api/` + `database/schema.sql`) paired with a **static React frontend** (`dist/`).

## 1. Requirements on External Hosting
- **PHP**: 8.1 or newer with extensions `pdo`, `pdo_mysql`, `json`, `mbstring`
- **Database**: MySQL 8.0+ or MariaDB 10.6+
- **Web Server**: Apache (with `mod_rewrite`) or Nginx + PHP-FPM

## 2. Import the MySQL Schema
Run `database/schema.sql` against your MySQL server:
```bash
mysql -u root -p < database/schema.sql
```
This creates the `study_abroad_cigma` database and tables:
- `site_config` (live CMS overrides)
- `inquiries` (student leads & CRM pipeline)
- `lead_activities` (per-lead timeline events)
- `visitor_logs` (public analytics events)
- `admin_credentials` (master passcode hash)
- `admin_advisors` (team advisor accounts)
- `admin_sessions` (SHA-256 bearer sessions)
- `audit_logs` (backoffice security & change log)

## 3. Configure Environment Variables
Copy `.env.example` to `.env` in your web root (above or alongside `api/`, protected by `.htaccess` / Nginx rules):
```env
MYSQL_HOST=127.0.0.1
MYSQL_PORT=3306
MYSQL_DATABASE=study_abroad_cigma
MYSQL_USER=cigma_app
MYSQL_PASSWORD=your_strong_password
MYSQL_CHARSET=utf8mb4
ADMIN_PASSCODE=
```
Leave `ADMIN_PASSCODE` blank to claim the initial master passcode through the `/admin` UI on first visit, or set it to enforce an environment-managed passcode.

## 4. Build & Upload Files
Build the static frontend bundle once (`npm run build` outputs to `dist/`), then upload:
1. All files inside `dist/` (including `index.html`, `assets/`, `media/`, `.htaccess`) to your web root (e.g., `public_html/`).
2. The `api/` folder into your web root (`public_html/api/`).
3. Your `.env` file into `public_html/` (or `public_html/api/.env`).

## 5. Verify
- Check API & MySQL connectivity: `GET https://yourdomain.com/api/health` â†’ `{"ok":true,"runtime":"php","database":"mysql"}`
- Open `https://yourdomain.com/` for the public Study Abroad portal.
- Open `https://yourdomain.com/admin` to claim or sign in to the backoffice.

## 6. Automated deployment to Hostinger

The GitHub Actions workflow at `.github/workflows/deploy-hostinger.yml` builds the frontend and stages `dist/` plus `api/` for upload to `public_html/` over SFTP using SSH on port `65002`. It runs on pushes to `main`.

Add these repository Actions secrets for uploads:
- `HOSTINGER_FTP_SERVER`
- `HOSTINGER_SSH_USERNAME`
- `HOSTINGER_FTP_PASSWORD`

The workflow verifies Hostinger's ECDSA SSH host-key fingerprint before uploading. Pushes build and verify the deployment package even before the SSH secrets are configured; the upload is skipped with a warning until all three secrets are available. For a manual build-only run, leave the `deploy` input off. To upload manually, enable `deploy`; the workflow fails clearly if an SSH secret is missing. The upload does not wipe the entire `public_html/` directory.

The workflow does not upload `.env` or configure MySQL. Create/configure the Hostinger database, import `database/schema.sql`, and place the required environment variables on the server before expecting API and backoffice database features to work. Never commit production credentials.
