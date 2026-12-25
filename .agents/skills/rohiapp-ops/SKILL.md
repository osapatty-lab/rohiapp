---
name: rohiapp-ops
description: Reusable operational recipe for RohiApp — architecture, non-negotiable rules (free/open tools, .env secrets, server-side calculations, GHS ₵ configurable currency, PWA mobile support), starting PostgreSQL/backend/frontend or Docker Compose, all 6 role test logins, testing, and troubleshooting.
---

# RohiApp Operations & Continuation Skill

Use this skill whenever continuing work on **RohiApp** (`c:\Users\SPtech\Downloads\Move These\SPtech Projects\Devotional`).

## Non-Negotiable Project Rules
1. **Free & open-source tools only** — no paid services or monthly plans (PostgreSQL, Node.js, React, Webpack, Docker, Let's Encrypt, free-tier hosting).
2. **Real database, server, and web app** — PostgreSQL (`pg` pool), Express + Socket.io API, React 18 + Redux Toolkit + Tailwind CSS.
3. **Mobile-first & installable PWA** — `frontend/public/manifest.json` + `frontend/public/sw.js` + responsive Tailwind layouts.
4. **Secrets in `.env` only** — never hardcode passwords or `JWT_SECRET` in source files.
5. **Server-side truth** — all statistics, streaks, completion rates, giving totals, and RBAC checks are computed and enforced on the backend.
6. **Currency setting** — defaults to **Ghanaian Cedis (`GHS` / `₵`, locale `en-GH`)**, stored in `system_settings` under key `'currency'` and editable in **Admin → System Config → Currency Settings**.

## Local Ports & Startup
- **PostgreSQL (`database/pgdata`):** port `5433` (explicitly set in `database/pgdata/postgresql.conf` to avoid colliding with system PostgreSQL on `5432`).
- **Backend API & Socket.io (`backend/`):** `http://localhost:4000`
- **Frontend Web App (`frontend/`):** `http://localhost:3000` (proxies `/api`, `/uploads`, `/socket.io` to `4000`)

### Start Locally (Manual)
```powershell
# 1. Start PostgreSQL on port 5433 (keep running)
& "C:\Program Files\PostgreSQL\18\bin\postgres.exe" -D (Resolve-Path 'database\pgdata').Path -p 5433

# 2. Apply schema/migrations/seeds when needed
$psql = 'C:\Program Files\PostgreSQL\18\bin\psql.exe'
$dbUrl = ((Get-Content .env | Where-Object { $_ -match '^DATABASE_URL=' } | Select-Object -First 1) -replace '^DATABASE_URL=', '')
& $psql "$dbUrl" -f database/migrations/002_admin_panel_update.sql
& $psql "$dbUrl" -f database/seed.sql
& $psql "$dbUrl" -f database/reset-demo-passwords.sql

# 3. Start backend & frontend (separate terminals)
npm run dev:backend
npm run dev:frontend
```

### Start with Docker Compose
```bash
docker compose up -d --build
```
- User App: `http://localhost:3000`
- Admin App: `http://localhost:3000/admin`
- Health Check: `http://localhost:4000/api/health`

## All 6 Role Test Logins
| Role | Email | Password |
|---|---|---|
| Standard User (`user`) | `maya@faithflow.app` | `Faith123!` |
| Standard User (`user`) | `jordan@faithflow.app` | `Faith123!` |
| Analytics Viewer (`analytics_viewer`) | `analytics@faithflow.app` | `Faith123!` |
| Content Manager (`content_manager`) | `content@faithflow.app` | `Faith123!` |
| Social Media Manager (`social_media_manager`) | `social@faithflow.app` | `Faith123!` |
| Admin (`admin`) | `admin@faithflow.app` | `Admin123!` |
| Super Admin (`super_admin`) | `superadmin@faithflow.app` | `Admin123!` |

## Testing & Verification Commands
- `npm test` — runs all unit, integration, E2E, RBAC, maintenance-mode, schema-integrity, and performance tests (`25 / 25` passing).
- `npm run build` — compiles optimized production Webpack bundle with `manifest.json`, `sw.js`, `runtimeChunk: 'single'`, and vendor splitting.

## Live Production URLs (Free Tier — $0/month)
- **User App (PWA, no badge):** `https://rohiapp.pages.dev` (Cloudflare Pages project `rohiapp`)
- **Admin Panel:** `https://rohiapp.pages.dev/admin`
- **Previous Netlify mirror:** `https://rohiapp-devotional.netlify.app` (Netlify site `27fbb5d9-5b5c-4988-88f2-94887a60f372`)
- **Backend API & Socket.io:** `https://rohiapp-api.onrender.com` (Render blueprint `render.yaml`)
- **Backend API & Socket.io:** `https://rohiapp-api.onrender.com` (Render blueprint `render.yaml`)
- **PostgreSQL Database:** Supabase project `rohiapp` (`ntsnobqwqwaqjxwreyge`, `eu-west-1` — use **Session pooler** IPv4 URL in Render `DATABASE_URL`)
- **Netlify Build Note:** `frontend/webpack.config.js` sets `optimization: { minimize: false }` because Webpack 5.114.1's default minimizer silently broke entry execution in production.
- **GitHub Repos (dual push on `origin`):**
  - `https://github.com/sptech-gh/faithflow-devotional.git`
  - `https://github.com/osapatty-lab/rohiapp.git` (also aliased as remote `rohiapp`)

## Key Reference Docs
- `instructions.md` — plain-language setup & operations guide
- `docs/HANDOVER.md` — system handover summary
- `docs/USER_ROLES.md` — full RBAC permissions matrix
- `docs/API.md` — REST API & Socket.io contract
- `docs/PRODUCTION_READINESS_REPORT.md` — test, security & performance report
