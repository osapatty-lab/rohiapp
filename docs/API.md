# RohiApp REST API & Socket.io Documentation

Base URL (production): `https://api.faithflow.app/api`  
Base URL (local dev): `http://localhost:5000/api`

Protected endpoints require header:
```http
Authorization: Bearer <jwt_token>
```

Mutating requests (`POST`, `PUT`, `DELETE`) verify the double-submit CSRF cookie (`XSRF-TOKEN`) and header (`X-CSRF-Token`) when a CSRF cookie has been issued via `GET /api/csrf-token`.

---

## System & Security

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/health` | Public | API health check |
| `GET` | `/api/csrf-token` | Public | Issue `XSRF-TOKEN` cookie and return `{ csrfToken }` |

---

## Public Content (`/api/public`)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/public/announcements` | Optional | Active, published, non-expired announcements ordered by priority (`private` visible only when authenticated) |
| `GET` | `/api/public/media` | Public | Active media platforms and published podcast episodes |
| `GET` | `/api/public/social-links` | Public | Active social links ordered by `display_order` |
| `GET` | `/api/public/branding` | Public | App branding configuration and maintenance mode status |

---

## Authentication (`/api/auth`)

| Method | Endpoint | Auth | Body | Description |
|--------|----------|------|------|-------------|
| `POST` | `/api/auth/register` | Public | `{ email, password, username }` | Register new user, queue verification email, return JWT & user |
| `POST` | `/api/auth/login` | Public | `{ email, password }` | Authenticate with email/password, return JWT & user |
| `POST` | `/api/auth/social` | Public | `{ provider, email, providerId, username?, profilePicture? }` | Sign in/up via `google` or `facebook` |
| `POST` | `/api/auth/verify-email` | Public | `{ token }` | Verify account email address |
| `POST` | `/api/auth/forgot-password` | Public | `{ email }` | Queue password reset token email |
| `POST` | `/api/auth/reset-password` | Public | `{ token, newPassword }` | Reset password with valid token |
| `GET` | `/api/auth/me` | Bearer | — | Get currently authenticated user profile |

---

## Users & Personalization (`/api/users`)

| Method | Endpoint | Auth | Body | Description |
|--------|----------|------|------|-------------|
| `GET` | `/api/users/profile` | Bearer | — | User profile + earned achievement badges |
| `PUT` | `/api/users/profile` | Bearer | `{ username?, bio?, privacy_settings?, notification_preferences? }` | Update profile, privacy, and notification settings |
| `POST` | `/api/users/avatar` | Bearer | `multipart/form-data` (`avatar`) | Upload profile picture (max 5 MB, JPEG/PNG/WebP/GIF) |
| `PUT` | `/api/users/preferences` | Bearer | `{ scripture_version?, worship_styles?, notification_frequency?, content_filters? }` | Update personalization preferences |
| `GET` | `/api/users/progress` | Bearer | — | Streaks, totals, badges, and recent reading history |

---

## Devotions (`/api/devotions`)

| Method | Endpoint | Auth | Params / Body | Description |
|--------|----------|------|---------------|-------------|
| `GET` | `/api/devotions/today` | Optional | `?tz=America/New_York` or `?date=YYYY-MM-DD` | Get today's published devotion in user's timezone |
| `GET` | `/api/devotions/history` | Optional | `?limit=30&offset=0&tag=` | List published devotions with user completion/save state |
| `GET` | `/api/devotions/saved` | Bearer | — | List user's bookmarked devotions |
| `GET` | `/api/devotions/:id` | Optional | — | Get single devotion details + user state |
| `POST` | `/api/devotions/save` | Bearer | `{ devotionId, isSaved?, notes? }` | Bookmark/unbookmark devotion and save notes |
| `POST` | `/api/devotions/complete` | Bearer | `{ devotionId, notes?, date? }` | Mark completed, update streak, award earned badges |
| `POST` | `/api/devotions/:id/share` | Optional | — | Increment share counter |
| `GET` | `/api/devotions/:id/prayers` | Optional | — | List prayer requests for a devotion |
| `POST` | `/api/devotions/:id/prayers` | Bearer | `{ content, isAnonymous? }` | Post prayer request |
| `POST` | `/api/devotions/prayers/:prayerId/pray` | Bearer | — | Increment prayer count |

---

## Community (`/api/community`)

| Method | Endpoint | Auth | Params / Body | Description |
|--------|----------|------|---------------|-------------|
| `GET` | `/api/community/feed` | Optional | `?devotionId=` | Nested discussion comment threads |
| `POST` | `/api/community/comment` | Bearer | `{ devotionId, content, parentId? }` | Post comment or reply (parses `@username` tags) |
| `POST` | `/api/community/comment/:id/react` | Bearer | `{ reactionType: 'like' \| 'dislike' }` | Toggle like/dislike reaction |
| `POST` | `/api/community/report` | Bearer | `{ targetType, targetId, reason }` | Flag content for admin moderation |
| `GET` | `/api/community/groups` | Optional | — | List all prayer groups |
| `POST` | `/api/community/group/create` | Bearer | `{ name, description?, category? }` | Create prayer group |
| `POST` | `/api/community/groups/:id/join` | Bearer | — | Join prayer group |
| `GET` | `/api/community/groups/:id/messages` | Bearer | — | Recent group chat messages |
| `POST` | `/api/community/groups/:id/messages` | Bearer | `{ content }` | HTTP fallback to send group message |
| `GET` | `/api/community/groups/:id/challenges` | Optional | — | List group challenges |
| `POST` | `/api/community/groups/:id/challenges` | Bearer | `{ title, description?, targetDays? }` | Create group challenge |
| `POST` | `/api/community/challenges/:id/progress` | Bearer | — | Increment personal challenge progress by 1 day |
| `GET` | `/api/community/groups/:id/events` | Optional | — | List group events |
| `POST` | `/api/community/groups/:id/events` | Bearer | `{ title, eventDate, location?, description? }` | Schedule group event |
| `POST` | `/api/community/events/:id/attendance` | Bearer | `{ status: 'going' \| 'checked_in' \| 'declined' }` | RSVP or check in to event |

---

## Worship (`/api/worship`)

| Method | Endpoint | Auth | Params / Body | Description |
|--------|----------|------|---------------|-------------|
| `GET` | `/api/worship/songs` | Optional | `?style=All` | List worship songs + style-based recommendations |
| `GET` | `/api/worship/playlists` | Bearer | — | User's custom playlists with songs |
| `POST` | `/api/worship/playlists` | Bearer | `{ name, description? }` | Create custom playlist |
| `POST` | `/api/worship/playlists/:id/songs` | Bearer | `{ songId }` | Add song to playlist |
| `DELETE` | `/api/worship/playlists/:id/songs/:songId` | Bearer | — | Remove song from playlist |

---

## Admin Panel (`/api/admin`)

Requires Bearer token with one of the admin roles: `super_admin` / `admin` (full access), `content_manager` (devotionals, announcements, reports), `social_media_manager` (media platforms, podcast episodes, social links), or `analytics_viewer` (read-only access to dashboards and lists).

### Media Uploads & Dashboard
| Method | Endpoint | Allowed Roles | Description |
|--------|----------|---------------|-------------|
| `POST` | `/api/admin/upload` | `super_admin`, `content_manager`, `social_media_manager` | Multipart upload (`file`, max 50MB: mp3, wav, ogg, mp4, webm, images). Returns `{ url, filename, mimetype, size }`. |
| `GET` | `/api/admin/analytics` | All admin roles | Engagement, devotionals, announcements, podcasts, active platforms, community stats, and recent activity timeline. |
| `GET` | `/api/admin/system-status` | All admin roles | API health, DB ping latency (ms), memory usage, uptime, maintenance mode, backups, recent audit logs. |
| `GET` | `/api/admin/audit-logs` | All admin roles | Last 100 admin audit trail entries. |

### Content Management — Devotionals
| Method | Endpoint | Allowed Roles | Description |
|--------|----------|---------------|-------------|
| `GET` | `/api/admin/devotionals/list` (alias: `/devotions`) | `content_manager`, `analytics_viewer` | All devotions including drafts and scheduled items. |
| `GET` | `/api/admin/devotionals/:id` | `content_manager`, `analytics_viewer` | Single devotional details. |
| `POST` | `/api/admin/devotionals/create` (alias: `/devotions`) | `content_manager` | Create or schedule devotional (supports `prayer_request`, `publish_date`, `audio_file_url`, `video_file_url`, `discussion_prompt`, `is_published`). |
| `PUT` | `/api/admin/devotionals/update/:id` (alias: `/devotions/:id`) | `content_manager` | Update devotional (increments `version`). |
| `DELETE` | `/api/admin/devotionals/delete/:id` (alias: `/devotions/:id`) | `content_manager` | Delete devotional. |

### Content Management — Announcements
| Method | Endpoint | Allowed Roles | Description |
|--------|----------|---------------|-------------|
| `GET` | `/api/admin/announcements/list` | `content_manager`, `analytics_viewer` | List announcements (filters: `priority`, `visibility`, `active`, `from`, `to`). |
| `POST` | `/api/admin/announcements/create` | `content_manager` | Create announcement with priority (1–5), visibility (`all`/`public`/`private`), image, link, and schedule. |
| `PUT` | `/api/admin/announcements/update/:id` | `content_manager` | Update announcement. |
| `DELETE` | `/api/admin/announcements/delete/:id` | `content_manager` | Delete announcement. |

### Social Media & Podcast Integration
| Method | Endpoint | Allowed Roles | Description |
|--------|----------|---------------|-------------|
| `GET` | `/api/admin/media-platforms/list` | `social_media_manager`, `analytics_viewer` | List YouTube, Facebook, Instagram, and Podcast platform configs. |
| `POST` | `/api/admin/media-platforms/create` | `social_media_manager` | Create media platform entry with URL, embed code, and metadata JSON. |
| `PUT` | `/api/admin/media-platforms/update/:id` | `social_media_manager` | Update media platform config or toggle active state. |
| `DELETE` | `/api/admin/media-platforms/delete/:id` | `social_media_manager` | Delete media platform entry. |
| `GET` | `/api/admin/podcast-episodes/list` | `social_media_manager`, `analytics_viewer` | List podcast episodes. |
| `POST` | `/api/admin/podcast-episodes/create` | `social_media_manager` | Create podcast episode with audio URL, duration, tags, cover art, and schedule. |
| `PUT` | `/api/admin/podcast-episodes/update/:id` | `social_media_manager` | Update podcast episode. |
| `DELETE` | `/api/admin/podcast-episodes/delete/:id` | `social_media_manager` | Delete podcast episode. |
| `GET` | `/api/admin/social-links/list` | `social_media_manager`, `analytics_viewer` | List social links ordered by `display_order`. |
| `POST` | `/api/admin/social-links/create` | `social_media_manager` | Create social link (`youtube`, `facebook`, `instagram`, `twitter`). |
| `PUT` | `/api/admin/social-links/update/:id` | `social_media_manager` | Update social link. |
| `DELETE` | `/api/admin/social-links/delete/:id` | `social_media_manager` | Delete social link. |

### User Management (`super_admin` / `admin` only)
| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/admin/users/list` (alias: `/users`) | List users (filters: `search`, `role`, `status=active|banned`). |
| `GET` | `/api/admin/users/export` | Export all users as CSV download. |
| `GET` | `/api/admin/users/:id` | User details + recent completions, comments, prayers, and admin audit events. |
| `PUT` | `/api/admin/users/update/:id` (alias: `/users/:id`) | Update user role, verification, or ban status. |
| `POST` | `/api/admin/users/ban/:id` | Ban/suspend user account (prevents login). |
| `POST` | `/api/admin/users/unban/:id` | Unban user account. |
| `POST` | `/api/admin/users/reset-password/:id` | Generate and send password reset link for user. |
| `POST` | `/api/admin/users/bulk` | Bulk `ban`, `unban`, or `role` update for selected `userIds`. |
| `DELETE` | `/api/admin/users/delete/:id` | Delete user account (cannot delete self). |

### System Configuration, Backups & Reports
| Method | Endpoint | Allowed Roles | Description |
|--------|----------|---------------|-------------|
| `GET` | `/api/admin/settings` | All admin roles | Retrieve `branding`, `notifications`, `maintenance`, `backup`, and `security` settings. |
| `PUT` | `/api/admin/settings/update` | `super_admin` / `admin` | Update system settings. |
| `POST` | `/api/admin/backup/create` | `super_admin` / `admin` | Create JSON snapshot backup and record it in `system_backups`. |
| `GET` | `/api/admin/reports` | `content_manager`, `analytics_viewer` | List moderation reports. |
| `PUT` | `/api/admin/reports/:id` | `content_manager` | Update report status (`pending`, `reviewed`, `dismissed`, `removed`). |

---

## Real-Time Events (Socket.io)

Authenticate by passing `auth: { token: '<jwt_token>' }` on connect.

- **Client -> Server**
  - `join_group(groupId)` — Subscribe to a prayer group room
  - `leave_group(groupId)` — Unsubscribe from a room
  - `typing({ groupId, isTyping })` — Broadcast typing indicator
  - `send_message({ groupId, content }, ack)` — Persist message to PostgreSQL and broadcast to room
- **Server -> Client**
  - `new_message(message)` — Broadcast newly saved group message
  - `user_typing({ groupId, userId, username, isTyping })` — Typing indicator update
