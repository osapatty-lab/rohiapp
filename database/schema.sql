-- FaithFlow PostgreSQL Database Schema
-- Strictly includes Users, Devotions, and User_Devotion tables with exact specified columns,
-- plus supporting tables for community, worship, personalization, and CMS features.

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- 1. USERS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255),
  username VARCHAR(100) UNIQUE NOT NULL,
  profile_picture TEXT,
  bio TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  -- Additional fields for auth, profile, personalization, admin roles & progress tracking
  role VARCHAR(30) NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin', 'super_admin', 'content_manager', 'social_media_manager', 'analytics_viewer')),
  is_banned BOOLEAN NOT NULL DEFAULT FALSE,
  banned_at TIMESTAMPTZ,
  ban_reason TEXT DEFAULT '',
  last_login_at TIMESTAMPTZ,
  two_factor_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  auth_provider VARCHAR(30) NOT NULL DEFAULT 'local' CHECK (auth_provider IN ('local', 'google', 'facebook')),
  provider_id VARCHAR(255),
  verification_token VARCHAR(255),
  reset_password_token VARCHAR(255),
  reset_password_expires TIMESTAMPTZ,
  privacy_settings JSONB NOT NULL DEFAULT '{"profile_visible": true, "show_streak": true, "allow_tagging": true}'::jsonb,
  notification_preferences JSONB NOT NULL DEFAULT '{"daily_reminder": true, "community_replies": true, "group_messages": true, "email_digest": false}'::jsonb,
  preferences JSONB NOT NULL DEFAULT '{"scripture_version": "NIV", "worship_styles": ["Contemporary", "Acoustic"], "notification_frequency": "daily", "content_filters": []}'::jsonb,
  current_streak INTEGER NOT NULL DEFAULT 0,
  longest_streak INTEGER NOT NULL DEFAULT 0,
  last_completed_date DATE
);

DROP TRIGGER IF EXISTS trg_users_updated_at ON users;
CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================
-- 2. DEVOTIONS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS devotions (
  id SERIAL PRIMARY KEY,
  date DATE UNIQUE NOT NULL,
  title VARCHAR(255) NOT NULL,
  scripture_text TEXT NOT NULL,
  devotion_content TEXT NOT NULL,
  audio_url TEXT,
  video_url TEXT,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  -- Additional fields for multiple scripture versions, prayer, discussion, scheduling & sharing
  scripture_reference VARCHAR(120) NOT NULL DEFAULT '',
  scripture_versions JSONB NOT NULL DEFAULT '{}'::jsonb,
  prayer_request TEXT NOT NULL DEFAULT '',
  discussion_prompt TEXT NOT NULL DEFAULT '',
  publish_date TIMESTAMPTZ,
  version INTEGER NOT NULL DEFAULT 1,
  tags TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  share_count INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_devotions_date ON devotions(date DESC);
CREATE INDEX IF NOT EXISTS idx_devotions_published ON devotions(is_published, date DESC);

DROP TRIGGER IF EXISTS trg_devotions_updated_at ON devotions;
CREATE TRIGGER trg_devotions_updated_at
  BEFORE UPDATE ON devotions
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================
-- 3. USER_DEVOTION TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS user_devotion (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  devotion_id INTEGER NOT NULL REFERENCES devotions(id) ON DELETE CASCADE,
  is_saved BOOLEAN NOT NULL DEFAULT FALSE,
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  notes TEXT DEFAULT '',
  completed_at TIMESTAMPTZ,
  PRIMARY KEY (user_id, devotion_id)
);

CREATE INDEX IF NOT EXISTS idx_user_devotion_user ON user_devotion(user_id);
CREATE INDEX IF NOT EXISTS idx_user_devotion_devotion ON user_devotion(devotion_id);

-- ============================================================
-- 4. PRAYER REQUESTS
-- ============================================================
CREATE TABLE IF NOT EXISTS prayer_requests (
  id SERIAL PRIMARY KEY,
  devotion_id INTEGER NOT NULL REFERENCES devotions(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  is_anonymous BOOLEAN NOT NULL DEFAULT FALSE,
  pray_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_prayer_requests_devotion ON prayer_requests(devotion_id);

-- ============================================================
-- 5. COMMUNITY COMMENTS, REACTIONS & REPORTS
-- ============================================================
CREATE TABLE IF NOT EXISTS comments (
  id SERIAL PRIMARY KEY,
  devotion_id INTEGER NOT NULL REFERENCES devotions(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  parent_id INTEGER REFERENCES comments(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  tagged_usernames TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  likes_count INTEGER NOT NULL DEFAULT 0,
  dislikes_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_comments_devotion ON comments(devotion_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_comments_parent ON comments(parent_id);

DROP TRIGGER IF EXISTS trg_comments_updated_at ON comments;
CREATE TRIGGER trg_comments_updated_at
  BEFORE UPDATE ON comments
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS comment_reactions (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  comment_id INTEGER NOT NULL REFERENCES comments(id) ON DELETE CASCADE,
  reaction_type VARCHAR(10) NOT NULL CHECK (reaction_type IN ('like', 'dislike')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, comment_id)
);

CREATE TABLE IF NOT EXISTS content_reports (
  id SERIAL PRIMARY KEY,
  reporter_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_type VARCHAR(30) NOT NULL CHECK (target_type IN ('comment', 'prayer_request', 'group_message')),
  target_id INTEGER NOT NULL,
  reason TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reviewed', 'dismissed', 'removed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_content_reports_status ON content_reports(status);

-- ============================================================
-- 6. PRAYER GROUPS, CHAT, CHALLENGES & EVENTS
-- ============================================================
CREATE TABLE IF NOT EXISTS prayer_groups (
  id SERIAL PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category VARCHAR(60) NOT NULL DEFAULT 'General',
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS group_members (
  group_id INTEGER NOT NULL REFERENCES prayer_groups(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role VARCHAR(20) NOT NULL DEFAULT 'member' CHECK (role IN ('member', 'leader')),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (group_id, user_id)
);

CREATE TABLE IF NOT EXISTS group_messages (
  id SERIAL PRIMARY KEY,
  group_id INTEGER NOT NULL REFERENCES prayer_groups(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_group_messages_group ON group_messages(group_id, created_at ASC);

CREATE TABLE IF NOT EXISTS group_challenges (
  id SERIAL PRIMARY KEY,
  group_id INTEGER NOT NULL REFERENCES prayer_groups(id) ON DELETE CASCADE,
  title VARCHAR(150) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  target_days INTEGER NOT NULL DEFAULT 7,
  start_date DATE NOT NULL DEFAULT CURRENT_DATE,
  end_date DATE,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS group_challenge_participants (
  challenge_id INTEGER NOT NULL REFERENCES group_challenges(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  progress_days INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (challenge_id, user_id)
);

CREATE TABLE IF NOT EXISTS group_events (
  id SERIAL PRIMARY KEY,
  group_id INTEGER NOT NULL REFERENCES prayer_groups(id) ON DELETE CASCADE,
  title VARCHAR(150) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  event_date TIMESTAMPTZ NOT NULL,
  location VARCHAR(255) NOT NULL DEFAULT 'Online',
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS event_attendance (
  event_id INTEGER NOT NULL REFERENCES group_events(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL DEFAULT 'going' CHECK (status IN ('going', 'checked_in', 'declined')),
  checked_in_at TIMESTAMPTZ,
  PRIMARY KEY (event_id, user_id)
);

-- ============================================================
-- 7. ACHIEVEMENT BADGES
-- ============================================================
CREATE TABLE IF NOT EXISTS user_badges (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  badge_key VARCHAR(60) NOT NULL,
  badge_name VARCHAR(100) NOT NULL,
  badge_description TEXT NOT NULL,
  earned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, badge_key)
);

-- ============================================================
-- 8. WORSHIP MUSIC LIBRARY & PLAYLISTS
-- ============================================================
CREATE TABLE IF NOT EXISTS worship_songs (
  id SERIAL PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  artist VARCHAR(150) NOT NULL,
  worship_style VARCHAR(60) NOT NULL,
  duration_seconds INTEGER NOT NULL DEFAULT 240,
  audio_url TEXT,
  video_url TEXT,
  cover_url TEXT,
  spotify_url TEXT,
  apple_music_url TEXT,
  is_recommended BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS playlists (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name VARCHAR(120) NOT NULL,
  description TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS playlist_songs (
  playlist_id INTEGER NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
  song_id INTEGER NOT NULL REFERENCES worship_songs(id) ON DELETE CASCADE,
  added_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (playlist_id, song_id)
);

-- ============================================================
-- 9. ADMIN PANEL CMS: ANNOUNCEMENTS
-- ============================================================
CREATE TABLE IF NOT EXISTS announcements (
  id SERIAL PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  content TEXT NOT NULL,
  image_url TEXT,
  link_url TEXT,
  priority_level INTEGER NOT NULL DEFAULT 3 CHECK (priority_level BETWEEN 1 AND 5),
  visibility VARCHAR(20) NOT NULL DEFAULT 'all' CHECK (visibility IN ('all', 'public', 'private')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  published_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_announcements_active_priority
  ON announcements(is_active, priority_level DESC, published_at DESC);

DROP TRIGGER IF EXISTS trg_announcements_updated_at ON announcements;
CREATE TRIGGER trg_announcements_updated_at
  BEFORE UPDATE ON announcements
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================
-- 10. SOCIAL MEDIA INTEGRATION: MEDIA PLATFORMS
-- ============================================================
CREATE TABLE IF NOT EXISTS media_platforms (
  id SERIAL PRIMARY KEY,
  platform_name VARCHAR(30) NOT NULL CHECK (platform_name IN ('youtube', 'facebook', 'instagram', 'podcast')),
  platform_url TEXT NOT NULL,
  embed_code TEXT DEFAULT '',
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_media_platforms_updated_at ON media_platforms;
CREATE TRIGGER trg_media_platforms_updated_at
  BEFORE UPDATE ON media_platforms
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================
-- 11. PODCAST EPISODES
-- ============================================================
CREATE TABLE IF NOT EXISTS podcast_episodes (
  id SERIAL PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  audio_file_url TEXT NOT NULL,
  cover_image_url TEXT,
  category_tags TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  duration INTEGER NOT NULL DEFAULT 0,
  publish_date TIMESTAMPTZ,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_podcast_episodes_published
  ON podcast_episodes(is_published, publish_date DESC);

DROP TRIGGER IF EXISTS trg_podcast_episodes_updated_at ON podcast_episodes;
CREATE TRIGGER trg_podcast_episodes_updated_at
  BEFORE UPDATE ON podcast_episodes
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================
-- 12. SOCIAL LINKS
-- ============================================================
CREATE TABLE IF NOT EXISTS social_links (
  id SERIAL PRIMARY KEY,
  platform_name VARCHAR(30) NOT NULL CHECK (platform_name IN ('youtube', 'facebook', 'instagram', 'twitter')),
  url TEXT NOT NULL,
  icon_class VARCHAR(80) NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_social_links_updated_at ON social_links;
CREATE TRIGGER trg_social_links_updated_at
  BEFORE UPDATE ON social_links
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================
-- 13. SYSTEM SETTINGS, AUDIT LOGS & BACKUPS
-- ============================================================
CREATE TABLE IF NOT EXISTS system_settings (
  key VARCHAR(100) PRIMARY KEY,
  value JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id SERIAL PRIMARY KEY,
  admin_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  action VARCHAR(100) NOT NULL,
  target_type VARCHAR(60),
  target_id VARCHAR(60),
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip_address VARCHAR(64),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created ON admin_audit_logs(created_at DESC);

CREATE TABLE IF NOT EXISTS system_backups (
  id SERIAL PRIMARY KEY,
  filename VARCHAR(255) NOT NULL,
  size_bytes BIGINT NOT NULL DEFAULT 0,
  status VARCHAR(30) NOT NULL DEFAULT 'completed',
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
