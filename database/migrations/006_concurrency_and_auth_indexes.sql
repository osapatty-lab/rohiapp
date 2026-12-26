-- 006_concurrency_and_auth_indexes.sql
-- Idempotent indexes for case-insensitive auth lookups, OAuth provider lookup,
-- filtered worship catalogs, and podcast episode foreign keys under 100+ concurrent users.

CREATE INDEX IF NOT EXISTS idx_users_lower_email
  ON users (LOWER(email));

CREATE INDEX IF NOT EXISTS idx_users_lower_username
  ON users (LOWER(username));

CREATE INDEX IF NOT EXISTS idx_users_provider
  ON users (auth_provider, provider_id)
  WHERE provider_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_worship_songs_style_rec
  ON worship_songs (LOWER(worship_style), is_recommended DESC, title ASC);

CREATE INDEX IF NOT EXISTS idx_podcast_episodes_created_by
  ON podcast_episodes (created_by);
