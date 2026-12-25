-- Migration 003: Add video_url support to worship_songs so admins can upload music & videos
ALTER TABLE worship_songs
  ADD COLUMN IF NOT EXISTS video_url TEXT;
