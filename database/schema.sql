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
  -- Additional fields for auth, profile, personalization & progress tracking
  role VARCHAR(20) NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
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
  -- Additional fields for multiple scripture versions, discussion & sharing
  scripture_reference VARCHAR(120) NOT NULL DEFAULT '',
  scripture_versions JSONB NOT NULL DEFAULT '{}'::jsonb,
  discussion_prompt TEXT NOT NULL DEFAULT '',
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
