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

## Admin CMS (`/api/admin`, requires `role = 'admin'`)

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/admin/analytics` | DAU, completion rate, bookmarks, shares, comments, prayers, groups, pending reports |
| `GET` | `/api/admin/devotions` | All devotions including unpublished/scheduled |
| `POST` | `/api/admin/devotions` | Create or schedule devotion |
| `PUT` | `/api/admin/devotions/:id` | Update devotion |
| `DELETE` | `/api/admin/devotions/:id` | Delete devotion |
| `GET` | `/api/admin/users` | List all users |
| `PUT` | `/api/admin/users/:id` | Update user role or verification status |
| `GET` | `/api/admin/reports` | List moderation reports |
| `PUT` | `/api/admin/reports/:id` | Update report status (`pending`, `reviewed`, `dismissed`, `removed`) |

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
