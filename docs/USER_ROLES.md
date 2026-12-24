# RohiApp — User Roles and Capabilities

This document defines all six user roles in RohiApp and maps their capabilities directly to the live backend RBAC implementation in `backend/src/middleware/auth.js`, `backend/src/routes/admin.routes.js`, `backend/src/routes/community.routes.js`, and `docs/API.md`.

---

## RBAC Summary Matrix

| Capability / Module | `user` | `analytics_viewer` | `content_manager` | `social_media_manager` | `admin` | `super_admin` |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| Public & Authenticated App Features | Yes | Yes | Yes | Yes | Yes | Yes |
| Admin Analytics, System Status, Settings & Audit Logs (`GET`) | — | Read | Read | Read | Read | Read |
| Devotionals (`/api/admin/devotionals/*`) | — | Read | Full CRUD | — | Full CRUD | Full CRUD |
| Announcements (`/api/admin/announcements/*`) | — | Read | Full CRUD | — | Full CRUD | Full CRUD |
| Moderation Reports (`/api/admin/reports/*`) | — | Read | Read / Update | — | Read / Update | Read / Update |
| Media Platforms (`/api/admin/media-platforms/*`) | — | Read | — | Full CRUD | Full CRUD | Full CRUD |
| Podcast Episodes (`/api/admin/podcast-episodes/*`) | — | Read | — | Full CRUD | Full CRUD | Full CRUD |
| Social Links (`/api/admin/social-links/*`) | — | Read | — | Full CRUD | Full CRUD | Full CRUD |
| Media Uploads (`POST /api/admin/upload`, max 50 MB) | — | — | Yes | Yes | Yes | Yes |
| User Management (`/api/admin/users/*`, ban/unban/reset/bulk/CSV) | — | — | — | — | Full Access | Full Access |
| System Configuration (`PUT /api/admin/settings/update`) | — | — | — | — | Yes | Yes |
| Snapshot Backups (`POST /api/admin/backup/create`) | — | — | — | — | Yes | Yes |

> **Implementation Note:** In `backend/src/middleware/auth.js`, `admin` and `super_admin` currently share the `SUPER_ROLES` tier (`['admin', 'super_admin']`) and grant identical full-system API access.

---

## User Roles & Permissions Matrix

### 1. Standard User (`user` — Default Role)
- **Authentication:**
  - Register (`POST /api/auth/register`), login with optional 30-day `rememberMe` (`POST /api/auth/login`), social sign-in (`POST /api/auth/social`)
  - Verify email (`POST /api/auth/verify-email`), forgot/reset password (`POST /api/auth/forgot-password`, `POST /api/auth/reset-password`)
  - Fetch current session (`GET /api/auth/me`)
- **Profile & Personalization:**
  - View/update profile, privacy, and notification settings (`GET/PUT /api/users/profile`)
  - Upload profile avatar (`POST /api/users/avatar`, max 5 MB)
  - Configure favorite scripture version (`NIV`, `ESV`, `KJV`), worship styles, and notification frequency (`PUT /api/users/preferences`)
  - View streaks, totals, achievement badges, and reading history (`GET /api/users/progress`)
- **Devotional Content:**
  - View today's devotion in local timezone (`GET /api/devotions/today`)
  - Browse historical devotions (`GET /api/devotions/history`) and saved bookmarks (`GET /api/devotions/saved`)
  - Save/bookmark devotions with reflection notes (`POST /api/devotions/save`)
  - Mark devotions complete to update streaks and earn badges (`POST /api/devotions/complete`)
  - Submit and pray for prayer requests (`GET/POST /api/devotions/:id/prayers`, `POST /api/devotions/prayers/:prayerId/pray`)
  - Increment share counter (`POST /api/devotions/:id/share`)
- **Worship & Playlists:**
  - Browse and filter worship songs (`GET /api/worship/songs`)
  - View playlists with nested songs in a single N+1-free query (`GET /api/worship/playlists`)
  - Create playlists and add/remove songs (`POST /api/worship/playlists`, `POST /api/worship/playlists/:id/songs`, `DELETE /api/worship/playlists/:id/songs/:songId`)
- **Community Features:**
  - View nested discussion feed (`GET /api/community/feed`)
  - Post comments/replies with `@username` mentions (`POST /api/community/comment`)
  - Toggle like/dislike reactions (`POST /api/community/comment/:id/react`)
  - Report inappropriate content (`POST /api/community/report`)
  - List, create, and join prayer groups (`GET /api/community/groups`, `POST /api/community/group/create`, `POST /api/community/groups/:id/join`)
  - Real-time group chat via Socket.io + HTTP fallback (`GET/POST /api/community/groups/:id/messages`)
  - Create and track group challenges (`GET/POST /api/community/groups/:id/challenges`, `POST /api/community/challenges/:id/progress`)
  - Create group events and track RSVP/check-in attendance (`GET/POST /api/community/groups/:id/events`, `POST /api/community/events/:id/attendance`)

### 2. Analytics Viewer (`analytics_viewer`)
- All **Standard User** capabilities
- **Read-Only Admin Dashboards:**
  - System engagement analytics and activity timeline (`GET /api/admin/analytics`)
  - Live system health, DB ping latency, memory, and backups (`GET /api/admin/system-status`)
  - Audit trail history (`GET /api/admin/audit-logs`) and settings view (`GET /api/admin/settings`)
  - Read-only list access to devotionals, announcements, media platforms, podcast episodes, social links, and moderation reports
  - Blocked (`403`) from all write/mutation endpoints and all user management endpoints

### 3. Content Manager (`content_manager`)
- All **Standard User** capabilities
- Read-only access to analytics, system status, settings, and audit logs
- **Devotionals CMS (`POST/PUT/DELETE/GET`):**
  - Manage devotions, drafts, schedules, scripture references, audio/video links, prayer requests, discussion prompts, and versioning (`/api/admin/devotionals/list`, `/:id`, `/create`, `/update/:id`, `/delete/:id`)
- **Announcements CMS:**
  - Create, filter, schedule, preview, update, and delete announcements with priority levels 1–5 and visibility (`all`, `public`, `private`) (`/api/admin/announcements/*`)
- **Media Upload & Moderation:**
  - Upload MP3/WAV/OGG audio, MP4/WebM video, and images up to 50 MB (`POST /api/admin/upload`)
  - Review and update community moderation reports (`GET /api/admin/reports`, `PUT /api/admin/reports/:id`)
- Blocked (`403`) from social platform/podcast management, user management, system config updates, and backups

### 4. Social Media Manager (`social_media_manager`)
- All **Standard User** capabilities
- Read-only access to analytics, system status, settings, and audit logs
- **Media Platforms Integration:**
  - Manage YouTube, Facebook, Instagram, and Podcast platform URLs, embed codes, metadata JSON, and active toggles (`/api/admin/media-platforms/*`)
- **Podcast Episodes:**
  - Create, schedule, edit, and delete podcast episodes with audio duration auto-detection in the Admin UI (`/api/admin/podcast-episodes/*`)
- **Social Links & Media Upload:**
  - Manage ordered social links for YouTube, Facebook, Instagram, and Twitter/X (`/api/admin/social-links/*`)
  - Upload media assets up to 50 MB (`POST /api/admin/upload`)
- Blocked (`403`) from devotionals, announcements, moderation reports, user management, system config updates, and backups

### 5. Admin (`admin`) & Super Admin (`super_admin`)
- All **Standard User**, **Content Manager**, **Social Media Manager**, and **Analytics Viewer** capabilities (`SUPER_ROLES`)
- **User Management:**
  - List and filter users by search, role, and status (`GET /api/admin/users/list`)
  - Export all users as CSV (`GET /api/admin/users/export`)
  - View user details and recent activity (`GET /api/admin/users/:id`)
  - Update roles, verification, and ban status (`PUT /api/admin/users/update/:id`)
  - Ban/unban users — immediately blocks `/api/auth/login` and `/api/auth/me` with `403` (`POST /api/admin/users/ban/:id`, `/unban/:id`)
  - Generate/send password reset links (`POST /api/admin/users/reset-password/:id`)
  - Bulk `ban`, `unban`, or `role` operations (`POST /api/admin/users/bulk`)
  - Delete accounts (`DELETE /api/admin/users/delete/:id`, self-deletion prevented)
- **System Configuration & Backups:**
  - Update `branding`, `notifications`, `maintenance`, `backup`, and `security` settings (`PUT /api/admin/settings/update`)
  - Maintenance mode toggle takes effect immediately across non-admin API routes (`503 { maintenance: true }`) via `clearMaintenanceCache()`
  - Trigger JSON snapshot backups recorded in `system_backups` (`POST /api/admin/backup/create`)

---

## Core User Activities
- **Content Consumption:** Daily timezone-aware devotionals, multi-version Scripture (`NIV`, `ESV`, `KJV`), audio/video worship clips, public announcements (`/api/public/announcements`), and published podcast episodes (`/api/public/media`).
- **Community Engagement:** Threaded comments with `@mentions`, like/dislike reactions, prayer groups with real-time Socket.io chat, challenges, and event attendance tracking.
- **Personal Development:** Completion streaks, achievement badges, saved bookmarks, reflection notes, and custom worship playlists.
- **Social Interaction:** Prayer requests with anonymous posting, pray counts, social sharing, and ordered community social links (`/api/public/social-links`).

---

## Security & Access Controls
- **Authentication:** `bcryptjs` (cost 10) password hashing, JWT tokens (`7d` default, `30d` with `rememberMe`), ban enforcement on both login and `/me`, and password reset flows.
- **Authorization:** Fine-grained RBAC middleware (`authenticate`, `requireAdmin`, `requireAdminRole`) with `403` enforcement on unauthorized routes.
- **Application Protection:** Double-submit CSRF protection (`XSRF-TOKEN` + `X-CSRF-Token`), Helmet headers, Express rate limiting, parameterized SQL across all routes, strict MIME upload allowlist (50 MB max), and `admin_audit_logs` trail.
- **Privacy Controls:** Per-user `privacy_settings`, `notification_preferences`, and CSV user export for admins.

---

## Platform Capabilities
- **Responsive Web App:** React 18 + Redux Toolkit + Tailwind CSS, with route-level code splitting, vendor/runtime chunk separation, dark mode, high contrast mode, and WCAG 2.1 AA focus/ARIA support.
- **Offline Support:** Service worker (`public/sw.js`) and client-side offline storage for reading devotionals.
- **Real-Time & Public APIs:** Socket.io group chat plus public CMS read endpoints (`/api/public/announcements`, `/api/public/media`, `/api/public/social-links`, `/api/public/branding`).

---

## Workflow Examples

### New User Journey
1. Register via `/register` (`POST /api/auth/register`) and verify email.
2. Sign in via `/login` with optional **Show/Hide Password** and **Remember me**.
3. Configure preferred Scripture version and worship styles on `/profile`.
4. Read and complete today's devotion on `/` to start a streak.
5. Join a prayer group on `/community`, comment with `@mentions`, and build a playlist on `/worship`.

### Content Creator Workflow (`content_manager` / `social_media_manager`)
1. Sign in with assigned admin role and open `/admin`.
2. Create or edit devotionals, announcements, media platform configs, or podcast episodes.
3. Upload MP3/WAV/MP4/WebM/image assets via `POST /api/admin/upload` (max 50 MB).
4. Schedule or publish content and review engagement on the Overview tab.

### Administrator Workflow (`admin` / `super_admin`)
1. Sign in and open `/admin`.
2. Monitor system health, DB ping latency, and recent `admin_audit_logs`.
3. Manage user roles, bans, password resets, and CSV exports under **Users**.
4. Review flagged content under **Reports**.
5. Configure branding, notifications, maintenance mode, security policy, and snapshot backups under **System Config**.
