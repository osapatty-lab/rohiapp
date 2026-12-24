# RohiApp — Reusable Setup & Operations Recipe

Step-by-step instructions for installing, running, testing, backing up, and deploying **RohiApp**.

---

## 1. Prerequisites

- **Option A (Recommended — Docker):** Docker Desktop / Docker Engine with Docker Compose v2
- **Option B (Local Manual Setup):**
  - Node.js `>= 18` (tested on `v22.23.2`)
  - PostgreSQL `>= 15` (tested on `18.6`)
  - `npm >= 9`

---

## 2. Environment Configuration

Copy `.env.example` to `.env` in the repository root and set strong values:

```env
NODE_ENV=development
PORT=4000
POSTGRES_DB=faithflow
POSTGRES_USER=postgres
POSTGRES_PASSWORD=your_strong_db_password
PG_PORT=5433
DATABASE_URL=postgresql://postgres:your_strong_db_password@localhost:5433/faithflow
JWT_SECRET=replace_with_a_64_char_random_hex_secret
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:3000
API_BASE_URL=http://localhost:4000
REDIS_URL=
```

> **Security Note:** Never commit `.env` to Git. In production, set `NODE_ENV=production`, terminate HTTPS/TLS at your reverse proxy or host, and generate `JWT_SECRET` using:
> ```bash
> node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
> ```

---

## 3. Quick Start with Docker Compose

```bash
docker compose up -d --build
```

This automatically:
1. Starts PostgreSQL (`postgres:16-alpine`), runs `database/schema.sql` and `database/seed.sql` on first boot, and waits until healthy.
2. Builds and starts the Express/Socket.io API on `http://localhost:4000`.
3. Builds the React/Webpack production bundle and serves it via Nginx on `http://localhost:3000` (with `/api`, `/uploads`, and `/socket.io` proxied to the backend and a `55M` upload limit for 50 MB media files).

- **User App:** `http://localhost:3000`
- **Admin Panel:** `http://localhost:3000/admin`
- **API Health Check:** `http://localhost:4000/api/health`

To stop containers (keeping data volumes intact):
```bash
docker compose down
```

---

## 4. Manual Local Setup (Without Docker)

### A. Install Dependencies
```bash
npm run install:all
```

### B. Start PostgreSQL on Port `5433`
If using the project's local cluster (`database/pgdata`, configured with `port = 5433` to avoid colliding with a system PostgreSQL service on `5432`):

**Windows PowerShell:**
```powershell
& "C:\Program Files\PostgreSQL\18\bin\postgres.exe" -D (Resolve-Path 'database\pgdata').Path -p 5433
```

### C. Initialize or Migrate Database
For a **fresh** database:
```bash
psql "$DATABASE_URL" -f database/schema.sql
psql "$DATABASE_URL" -f database/seed.sql
```

For an **existing** database upgrading to the Admin Panel Update:
```bash
psql "$DATABASE_URL" -f database/migrations/002_admin_panel_update.sql
psql "$DATABASE_URL" -f database/reset-demo-passwords.sql
```

### D. Run Backend & Frontend Dev Servers
Open two terminals:
```bash
npm run dev:backend   # API + Socket.io on http://localhost:4000
npm run dev:frontend  # Webpack dev server on http://localhost:3000
```

---

## 5. Seeded Demo Login Credentials

These accounts are created by `database/seed.sql` (and updated by `database/reset-demo-passwords.sql`):

| Role | Email | Password | Username |
|------|-------|----------|----------|
| **Super Admin** (`super_admin` — full access) | `superadmin@faithflow.app` | `Admin123!` | `rohi_superadmin` |
| **Admin** (`admin` — full access) | `admin@faithflow.app` | `Admin123!` | `pastor_alex` |
| **Content Manager** (`content_manager`) | `content@faithflow.app` | `Faith123!` | `content_lead` |
| **Social Media Manager** (`social_media_manager`) | `social@faithflow.app` | `Faith123!` | `social_lead` |
| **Analytics Viewer** (`analytics_viewer`) | `analytics@faithflow.app` | `Faith123!` | `insights_viewer` |
| **Standard User** (`user`) | `maya@faithflow.app` | `Faith123!` | `maya_grace` |
| **Standard User** (`user`) | `jordan@faithflow.app` | `Faith123!` | `jordan_k` |

### Default Currency Setting
Money figures default to **Ghanaian Cedis (`GHS` / `₵`, locale `en-GH`)** and are stored in PostgreSQL (`system_settings` key: `currency`). Admins can change the currency anytime under **Admin Panel → System Config → Currency Settings**.

---

## 6. Testing & Production Build

```bash
# Run all unit, integration, E2E, RBAC, maintenance-mode & DB integrity tests
npm test

# Build optimized Webpack production bundle into frontend/dist/
npm run build
```

---

## 7. Security & Maintenance Checklist

- [ ] Strong unique `JWT_SECRET` set in environment
- [ ] `NODE_ENV=production` enabled (activates `secure` flag on `XSRF-TOKEN` cookie over HTTPS)
- [ ] HTTPS/TLS enabled (Let's Encrypt or hosting provider SSL)
- [ ] `CLIENT_URL` restricted to your production origin (CORS)
- [ ] Daily PostgreSQL backups configured (`pg_dump` or Admin Panel `/admin` → **System Config** → **Create Backup Now**)
- [ ] `admin_audit_logs` monitored regularly
- [ ] Change all demo account passwords before exposing to public users

---

## 8. Troubleshooting

- **Login returns `503 Database connection unavailable` (or `ECONNREFUSED`):** Ensure PostgreSQL is running on port `5433` and matches `DATABASE_URL` in `.env`.
- **PostgreSQL fails to bind port `5432`:** Another PostgreSQL service already occupies `5432`. Keep `port = 5433` in `database/pgdata/postgresql.conf` or start with `-p 5433`.
- **Demo login returns `401 Invalid email or password`:** Run `database/reset-demo-passwords.sql` against your database.
- **Admin upload returns `400`:** Check MIME type (allowed: MP3, WAV, OGG, MP4, WebM, JPEG, PNG, WebP, GIF; max size `50 MB`).
- **API returns `503 { maintenance: true }`:** Maintenance mode is enabled in **Admin → System Config**; toggle it off and save to restore access immediately.

---

## 9. Free / Low-Cost Deployment Options

- **Frontend:** Netlify (uses `netlify.toml` in repo root, free HTTPS + SPA routing)
- **Backend:** Render (uses `render.yaml` in repo root, free Node.js 22 web service)
- **Database:** Supabase free PostgreSQL (apply `database/schema.sql` and `database/seed.sql`)
- **SSL:** Automatic free Let's Encrypt TLS on all platforms above
