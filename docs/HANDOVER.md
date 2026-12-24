# RohiApp — Production-Ready System Handover

## System Overview
**RohiApp** is a complete, production-ready church devotional and community platform for Gen-Z audiences (ages 16–35). It includes both the user-facing app and a role-based Admin Panel, works responsively across mobile/tablet/desktop, and ships with PWA support (`manifest.json` + service worker `sw.js`).

---

## Technology Stack (Actual Codebase)
- **Frontend:** React 18, React Router v6, Redux Toolkit, Tailwind CSS, Axios, Socket.io Client, Webpack 5 (route-level `React.lazy`, `runtimeChunk: 'single'`, vendor bundle splitting)
- **Backend:** Node.js (v22 tested), Express.js, Socket.io, Multer (50 MB media uploads), Helmet, Double-submit CSRF, Express Rate Limiting, optional Redis cache
- **Database:** PostgreSQL (tested on 18.6, connection pooling via `pg`), 25 tables, 41 indexes, 33 foreign keys, 171 check constraints, 7 `updated_at` triggers
- **Auth & Security:** JWT (`7d` default / `30d` with `rememberMe`), `bcryptjs` (cost 10), fine-grained RBAC across 6 roles, ban enforcement on `/login` and `/me`, parameterized SQL across all routes, admin audit trail logging
- **Containerization:** Dockerfiles for backend & frontend (Nginx reverse proxy) + `docker-compose.yml`

---

## Project Structure
```text
├── docker-compose.yml
├── instructions.md                    # Reusable setup & operations recipe
├── package.json
├── .env.example
├── database/
│   ├── schema.sql                     # Full relational schema (25 tables)
│   ├── seed.sql                       # Verified demo users & sample data
│   ├── reset-demo-passwords.sql       # Password hash reset for existing DBs
│   └── migrations/
│       └── 002_admin_panel_update.sql # Idempotent Admin Panel migration
├── docs/
│   ├── API.md                         # REST API & Socket.io specification
│   ├── USER_ROLES.md                  # RBAC roles & capabilities matrix
│   ├── PRODUCTION_READINESS_REPORT.md # Test, security & performance audit
│   └── HANDOVER.md                    # This document
├── backend/
│   ├── Dockerfile
│   ├── .dockerignore
│   ├── package.json
│   ├── src/
│   │   ├── index.js, app.js
│   │   ├── config/                    # env, db, redis, maintenance
│   │   ├── middleware/                # auth, csrf, errorHandler, rateLimiter, upload, validate
│   │   ├── routes/                    # auth, users, devotions, community, worship, admin, public
│   │   ├── services/                  # auditService, badgeService, emailService
│   │   └── socket/                    # Socket.io real-time group chat
│   └── tests/
│       ├── unit.test.js               # Unit tests (Phase 1)
│       └── integration.e2e.test.js    # E2E, RBAC, maintenance, schema & perf tests
└── frontend/
    ├── Dockerfile
    ├── nginx.conf
    ├── .dockerignore
    ├── webpack.config.js
    ├── public/
    │   ├── index.html                 # PWA manifest & icon links
    │   ├── manifest.json              # Installable PWA web app manifest
    │   ├── sw.js                      # Offline service worker
    │   └── rohi-logo.png
    └── src/
        ├── App.jsx                    # Route-level code splitting
        ├── components/                # admin, common, community, devotion, layout, worship
        ├── pages/                     # All user & admin pages
        ├── services/                  # Axios API client, Socket.io, offline storage
        └── store/                     # Redux Toolkit slices
```

---

## Verified Test Summary
- **Command:** `npm test` (`node --test tests/*.test.js`)
- **Result:** **25 / 25 tests passed (100%, 0 failed, 8 suites, 6.21s)**
- **Performance:** 10 concurrent reads completed in **123.2 ms total** (~12.3 ms effective avg, target `< 500 ms`)
- **Frontend Build (`npm run build`):** passed (`exit code 0`), app entry chunk `63.9 KiB`, vendor bundle `305 KiB`, runtime chunk `3.39 KiB`, CSS `48.4 KiB`, plus 6 lazy route chunks.

See [PRODUCTION_READINESS_REPORT.md](PRODUCTION_READINESS_REPORT.md) for the complete audit and Revision 2 sign-off.

---

## Roles & Verified Demo Logins
Full RBAC matrix is documented in [USER_ROLES.md](USER_ROLES.md).

Seeded accounts (`database/seed.sql`):
- **Admin (`admin`):** `admin@faithflow.app` / `Admin123!`
- **Standard User (`user`):** `maya@faithflow.app` / `Faith123!`
- **Standard User (`user`):** `jordan@faithflow.app` / `Faith123!`

Roles available in the database: `user`, `analytics_viewer`, `content_manager`, `social_media_manager`, `admin`, `super_admin` (`admin` and `super_admin` share `SUPER_ROLES` full access).

---

## Quick Start
```bash
docker compose up -d --build
```
- **User App:** `http://localhost:3000`
- **Admin Panel:** `http://localhost:3000/admin`
- **API Health:** `http://localhost:4000/api/health`

For full manual setup, migrations, troubleshooting, and deployment steps, see [instructions.md](../instructions.md).

---

## Documentation Index
- [instructions.md](../instructions.md) — Setup, Docker, local DB, testing & deployment recipe
- [API.md](API.md) — REST API & Socket.io endpoints (including `/api/public/*` & `/api/admin/*`)
- [USER_ROLES.md](USER_ROLES.md) — 6-role RBAC matrix & capabilities
- [PRODUCTION_READINESS_REPORT.md](PRODUCTION_READINESS_REPORT.md) — Test results, fixes, schema & security audit
