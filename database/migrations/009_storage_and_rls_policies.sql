-- RohiApp Migration 009: Remove broad storage listing policy and add explicit
-- fail-closed deny policies for PostgREST roles (anon, authenticated).
--
-- 1. Public bucket `rohiapp-media` serves files via direct public object URLs
--    (/storage/v1/object/public/rohiapp-media/...) which do NOT require a SELECT
--    policy on storage.objects. Dropping the policy prevents public file listing.
-- 2. Adding explicit USING (false) WITH CHECK (false) policies preserves identical
--    deny-all PostgREST behavior while clearing INFO lint `0008_rls_enabled_no_policy`.
--    The Express backend connects via the owner/BYPASSRLS role and is unaffected.

DO $$
DECLARE
  tbl text;
BEGIN
  IF to_regclass('storage.objects') IS NOT NULL THEN
    DROP POLICY IF EXISTS "Public read access for rohiapp-media" ON storage.objects;
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon')
     AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    FOREACH tbl IN ARRAY ARRAY[
      'admin_audit_logs', 'announcements', 'church_event_reminders', 'church_events',
      'comment_reactions', 'comments', 'content_reports', 'devotions', 'donations',
      'event_attendance', 'group_challenge_participants', 'group_challenges',
      'group_events', 'group_members', 'group_messages', 'media_platforms',
      'playlist_songs', 'playlists', 'podcast_episodes', 'prayer_groups',
      'prayer_requests', 'sermon_notes', 'social_links', 'system_backups',
      'system_settings', 'testimonies', 'testimony_amens', 'user_badges',
      'user_blocks', 'user_devotion', 'users', 'worship_songs'
    ]
    LOOP
      EXECUTE format('DROP POLICY IF EXISTS "deny_postgrest_access" ON public.%I', tbl);
      EXECUTE format(
        'CREATE POLICY "deny_postgrest_access" ON public.%I FOR ALL TO anon, authenticated USING (false) WITH CHECK (false)',
        tbl
      );
    END LOOP;
  END IF;
END $$;
