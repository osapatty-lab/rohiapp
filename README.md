# RohiApp — Church Devotional Web Application

**RohiApp** is a responsive full-stack church devotional web application built for Gen-Z audiences (ages 16–35) using **React.js 18**, **Redux Toolkit**, **Tailwind CSS**, **Webpack 5**, **Node.js / Express**, **Socket.io**, and **PostgreSQL**.

---

## Tech Stack

- **Frontend:** React 18, React Router v6, Redux Toolkit, Tailwind CSS, Axios, Socket.io Client, Webpack 5
- **Backend:** Node.js, Express.js, PostgreSQL (`pg`), JWT Authentication, Socket.io, Helmet, CSRF Protection, Rate Limiting, optional Redis Cache
- **Design Palette (Rohi Emerald & Warm Ivory — 60-30-10 System):** Primary `#009833` (Rohi Logo Emerald), Secondary `#006B24` (Deep Shepherd Forest), Accent `#D99B26` (Sunlit Harvest Gold), Surface `#F7FAF7` (Whisper Mint-Ivory), Ink `#111A14` (Deep Forest Charcoal)
- **Responsive Breakpoints:** Mobile `320px–767px`, Tablet `768px–1023px`, Desktop `1024px+`

### Color System

Anchored to the exact emerald green sampled from the RohiApp church logo (`#009833`) using the **60-30-10 web design rule** (60% calm ivory/obsidian canvas, 30% emerald brand identity & cards, 10% warm harvest gold highlights):

| Token | Light Mode | Dark Mode | Role |
|-------|------------|-----------|------|
| `primary` | `#009833` (Rohi Emerald) | `#009833` | Primary CTAs, active nav, logo accent, progress ring start |
| `secondary` | `#006B24` (Deep Shepherd Forest) | `#006B24` | Hover states, scripture depth, WCAG AA contrast green |
| `accent` | `#D99B26` (Sunlit Harvest Gold) | `#D99B26` | Streaks, badges, gold highlights (dark `#111A14` ink on buttons) |
| `surface` / `darkbg` | `#F7FAF7` (Whisper Mint-Ivory) | `#0B120E` (Deep Forest Obsidian) | Main page background (60%) |
| `ink` | `#111A14` (Deep Forest Charcoal) | `#ECFDF5` (Emerald 50) | Primary body text |
| `darkcard` | `#FFFFFF` | `#121C16` | Card & input surfaces |
| `darkborder` | `#E2EBE4` | `#1F2F25` | Subtle dividers & borders |

---

## Project Structure

```text
├── package.json
├── docker-compose.yml              # Full-stack Docker orchestration
├── instructions.md                 # Reusable setup, migration & deployment recipe
├── .env.example
├── database/
│   ├── schema.sql          # Core + Admin Panel tables (announcements, media_platforms, podcast_episodes, social_links, system_settings, audit_logs, backups)
│   ├── migrations/         # Incremental SQL migrations (e.g. 002_admin_panel_update.sql)
│   ├── reset-demo-passwords.sql # Password hash reset script for existing DBs
│   └── seed.sql            # Sample devotions, songs, groups, announcements, platforms, podcasts & settings
├── docs/
│   ├── API.md                      # Full REST API & Socket.io specification
│   ├── USER_ROLES.md               # RBAC roles & capabilities matrix
│   ├── PRODUCTION_READINESS_REPORT.md # E2E test, security & performance audit
│   └── HANDOVER.md                 # Production system handover
├── backend/
│   ├── package.json
│   ├── .env.example
│   └── src/
│       ├── index.js
│       ├── app.js
│       ├── config/         # env, PostgreSQL pool, optional Redis cache
│       ├── middleware/     # auth, csrf, rateLimiter, upload, validate, errorHandler
│       ├── services/       # badgeService, emailService
│       ├── socket/         # Socket.io real-time group chat
│       └── routes/         # auth, users, devotions, community, worship, admin
└── frontend/
    ├── package.json
    ├── webpack.config.js
    ├── tailwind.config.js
    ├── public/             # index.html, sw.js (offline service worker)
    └── src/
        ├── services/       # Axios API client, Socket.io client, offline storage
        ├── store/          # Redux Toolkit slices
        ├── components/     # common, layout, devotion, community, worship
        └── pages/          # All application pages
```

---

## Environment Variables

Copy `.env.example` to `.env` (and `backend/.env` if running independently):

```env
NODE_ENV=production
DATABASE_URL=postgresql://user:pass@host:port/dbname
JWT_SECRET=your_jwt_secret_key
API_BASE_URL=https://api.faithflow.app
GOOGLE_CLIENT_ID=your_google_id
FACEBOOK_APP_ID=your_facebook_id
PORT=5000
CLIENT_URL=http://localhost:3000
REDIS_URL=
```

---

## Local Setup

1. **Install dependencies:**
   ```bash
   npm run install:all
   ```
2. **Initialize PostgreSQL database:**
   ```bash
   psql "$DATABASE_URL" -f database/schema.sql
   psql "$DATABASE_URL" -f database/seed.sql
   ```
3. **Start the backend API:**
   ```bash
   npm run dev:backend
   ```
4. **Start the frontend dev server (in a separate terminal):**
   ```bash
   npm run dev:frontend
   ```
   Open `http://localhost:3000`.

---

## Build Process & Deployment

```bash
npm run build
```

This creates the production Webpack bundle in `frontend/dist/`.

### Production Checklist
- Deploy `backend/` on a Node.js 18+ host with `NODE_ENV=production`, a strong `JWT_SECRET`, and managed PostgreSQL (`DATABASE_URL`).
- Serve `frontend/dist/` from a CDN/static host with HTTPS/SSL enabled and SPA fallback rewriting to `index.html`.
- Store audio/video media assets on a CDN for `< 2s` image and media loading.
- Configure automated daily PostgreSQL backups (`pg_dump` or managed snapshots).
- Optional: set `REDIS_URL` to enable Redis response caching for daily devotions.

---

## Security Guidelines

- **HTTPS/SSL:** Terminate TLS in front of the Node.js server and static host.
- **SQL Injection Prevention:** All PostgreSQL queries use parameterized statements (`$1`, `$2`, ...).
- **Input Validation:** Request bodies validated via `express-validator`.
- **CSRF Protection:** Double-submit cookie token (`XSRF-TOKEN` + `X-CSRF-Token`).
- **Rate Limiting:** Global API limiter (`300 req / 15 min`) and stricter Auth limiter (`30 req / 15 min`).
- **Password Security:** Passwords hashed with `bcryptjs`.

---

## User Manual & Admin Guide

- **Daily Devotion (`/`):** Automatically loads today's devotion based on your browser timezone. Switch between **NIV**, **ESV**, and **KJV**, listen to the audio meditation, watch the worship clip, bookmark or save offline, add reflection notes, complete to grow your streak, share to social media, post prayer requests, and discuss with `@username` mentions.
- **Library (`/history`):** Browse reading history, saved bookmarks, and offline downloads.
- **Community (`/community`):** Join or create prayer groups, chat in real time via Socket.io, track group challenges, RSVP/check in to events, and flag inappropriate content.
- **Worship (`/worship`):** Filter tracks by worship style, view personalized recommendations, open on Spotify or Apple Music, download for offline listening, and manage custom playlists.
- **Profile (`/profile`):** Upload an avatar, edit bio, configure privacy/notification preferences, choose favorite scripture version and worship styles, and view achievement badges.
- **Admin Panel (`/admin`):** Role-based access control for `super_admin` / `admin`, `content_manager`, `social_media_manager`, and `analytics_viewer`. Includes:
  - **Overview & Analytics:** Engagement metrics, system health (DB ping, memory, uptime, maintenance mode), audit activity timeline, and notification summary.
  - **Devotionals CMS:** Grid/list views, rich-text formatting toolbar, preview mode, audio/video upload (MP3/WAV/MP4/WebM up to 50MB), prayer request & discussion prompt fields, version tracking, and draft/scheduled/published status.
  - **Announcements:** Priority levels (1–5), visibility (`all`/`public`/`private`), image upload, external links, date-range filters, and live preview modal.
  - **Social Media & Podcasts:** YouTube/Facebook/Instagram/Podcast platform configs with auto embed-code generator, podcast episode manager with HTML5 audio duration auto-detection, and social links ordering.
  - **User Management (`super_admin`):** Search, role/status filters, ban/unban, role assignment, password reset, CSV export, activity viewer, and bulk actions.
  - **System Config (`super_admin`):** Branding colors & logo, notification toggles, maintenance mode, security settings (session timeout, 2FA policy), and JSON backup snapshots.
  - **Moderation Reports:** Review, dismiss, or remove flagged community content.
