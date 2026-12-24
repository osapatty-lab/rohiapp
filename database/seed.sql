-- FaithFlow Seed Data
-- Demo credentials (documented in README.md):
--   Admin: admin@faithflow.app / Admin123!
--   User:  maya@faithflow.app  / Faith123!
--   User:  jordan@faithflow.app / Faith123!

INSERT INTO users (email, password_hash, username, bio, is_verified, role, current_streak, longest_streak, last_completed_date, preferences)
VALUES
  (
    'admin@faithflow.app',
    '$2a$10$7S7E03BTJjUIcq9FBgSoDuxVW2RPGcDQ90DXDSBfNUsyifHLyKQDm',
    'pastor_alex',
    'Youth & Young Adults pastor building daily rhythms of grace and Scripture.',
    TRUE,
    'admin',
    14,
    21,
    CURRENT_DATE - INTERVAL '1 day',
    '{"scripture_version": "ESV", "worship_styles": ["Contemporary", "Acoustic"], "notification_frequency": "daily", "content_filters": []}'::jsonb
  ),
  (
    'maya@faithflow.app',
    '$2a$10$p.FCztImsVVzKZzHKnFijOzuse/Zb/zVp..2FNBP7rNRvpw2RwNJe',
    'maya_grace',
    'Coffee, lo-fi worship, and learning to trust the slow process.',
    TRUE,
    'user',
    5,
    12,
    CURRENT_DATE - INTERVAL '1 day',
    '{"scripture_version": "NIV", "worship_styles": ["Lo-Fi Worship", "Acoustic"], "notification_frequency": "daily", "content_filters": []}'::jsonb
  ),
  (
    'jordan@faithflow.app',
    '$2a$10$p.FCztImsVVzKZzHKnFijOzuse/Zb/zVp..2FNBP7rNRvpw2RwNJe',
    'jordan_k',
    'CS student, small group host, and late-night prayer warrior.',
    TRUE,
    'user',
    3,
    8,
    CURRENT_DATE - INTERVAL '1 day',
    '{"scripture_version": "KJV", "worship_styles": ["Gospel", "Contemporary"], "notification_frequency": "weekly", "content_filters": []}'::jsonb
  ),
  (
    'superadmin@faithflow.app',
    '$2a$10$7S7E03BTJjUIcq9FBgSoDuxVW2RPGcDQ90DXDSBfNUsyifHLyKQDm',
    'rohi_superadmin',
    'System Super Administrator overseeing security, backups, and settings.',
    TRUE,
    'super_admin',
    10,
    10,
    CURRENT_DATE - INTERVAL '1 day',
    '{"scripture_version": "NIV", "worship_styles": ["Contemporary"], "notification_frequency": "daily", "content_filters": []}'::jsonb
  ),
  (
    'content@faithflow.app',
    '$2a$10$p.FCztImsVVzKZzHKnFijOzuse/Zb/zVp..2FNBP7rNRvpw2RwNJe',
    'content_lead',
    'Content Manager curating daily devotionals and announcements.',
    TRUE,
    'content_manager',
    7,
    14,
    CURRENT_DATE - INTERVAL '1 day',
    '{"scripture_version": "ESV", "worship_styles": ["Acoustic"], "notification_frequency": "daily", "content_filters": []}'::jsonb
  ),
  (
    'social@faithflow.app',
    '$2a$10$p.FCztImsVVzKZzHKnFijOzuse/Zb/zVp..2FNBP7rNRvpw2RwNJe',
    'social_lead',
    'Social Media Manager handling podcasts, YouTube, Facebook, and Instagram.',
    TRUE,
    'social_media_manager',
    4,
    9,
    CURRENT_DATE - INTERVAL '1 day',
    '{"scripture_version": "NIV", "worship_styles": ["Gospel"], "notification_frequency": "daily", "content_filters": []}'::jsonb
  ),
  (
    'analytics@faithflow.app',
    '$2a$10$p.FCztImsVVzKZzHKnFijOzuse/Zb/zVp..2FNBP7rNRvpw2RwNJe',
    'insights_viewer',
    'Analytics Viewer reviewing engagement metrics and growth reports.',
    TRUE,
    'analytics_viewer',
    2,
    6,
    CURRENT_DATE - INTERVAL '1 day',
    '{"scripture_version": "NIV", "worship_styles": ["Contemporary"], "notification_frequency": "weekly", "content_filters": []}'::jsonb
  )
ON CONFLICT (email) DO NOTHING;

-- Real bcrypt hashes (cost 10) for Admin123! and Faith123! are configured above.

-- Seed 5 Devotions (350-450 words each, original Gen-Z devotional writing)
INSERT INTO devotions (
  date, title, scripture_reference, scripture_text, scripture_versions,
  devotion_content, audio_url, video_url, discussion_prompt, tags, created_by, is_published
)
VALUES
  (
    CURRENT_DATE,
    'Peace When Your Mind Won''t Log Off',
    'Philippians 4:6-7',
    'Bring your worries into honest prayer, and let steady peace guard your heart and mind today.',
    '{
      "NIV": "Do not let anxiety run the room; bring every request to God in honest prayer with gratitude, and steady peace will guard your heart and mind.",
      "ESV": "Stay anxious about nothing, but lift every need in prayer and thankfulness, and deep peace will watch over your thoughts.",
      "KJV": "Be careful for nothing; but in every thing by prayer and supplication with thanksgiving let your requests be made known unto God."
    }'::jsonb,
    'Let''s be real for a second: most of us don''t struggle to stay connected—we struggle to disconnect. Between late-night notifications, group chats, deadlines, and the constant pressure to have your entire life figured out by twenty-five, your mind can feel like forty browser tabs open at once. Even when you finally lie down to rest, your thoughts keep refreshing the feed.

When Scripture talks about bringing every worry into prayer, it isn''t telling you to pretend stress doesn''t exist or to slap a fake smile onto a heavy week. It''s offering a trade. Instead of rehearsing every worst-case scenario on repeat, you hand the weight directly to God—plainly, honestly, and without filtering out the messy parts. Prayer is not a polished performance; it is an unfiltered conversation with a Father who already knows what keeps you awake.

Notice the quiet habit tucked right beside prayer: gratitude. Thankfulness doesn''t erase hard circumstances, but it interrupts the spiral. When you pause to name three ordinary gifts—a text from a loyal friend, morning sunlight, a fresh cup of coffee, the strength to start again—you remind your nervous system that worry does not get the final vote. Gratitude zooms out the camera lens until you remember God has carried you through every storm you thought would undo you.

And the promise that follows is remarkably practical. Peace isn''t always a sudden lightning bolt that removes every obstacle on your calendar. More often, it acts like a steady sentinel posted at the door of your mind. Your exams, finances, or relationships might still need wisdom and work tomorrow, yet your heart no longer has to panic today.

So before you scroll one more time, take two slow minutes. Breathe in deeply, exhale the tension in your shoulders, and write down one worry you are tired of carrying solo. Turn that exact sentence into a prayer. Add one line of thanks for something good right in front of you. Tomorrow''s questions can wait until tomorrow; today, you are allowed to breathe and walk in quiet peace.

Prayer: God, thank You for meeting me right in the middle of a noisy week. I hand over the things I cannot control and ask You to guard my mind with steady, unshakable peace today. Amen.',
    'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
    'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
    'What is one notification, habit, or thought loop you want to mute this week so you can make room for peace?',
    ARRAY['peace', 'anxiety', 'prayer'],
    (SELECT id FROM users WHERE email = 'admin@faithflow.app'),
    TRUE
  ),
  (
    CURRENT_DATE - INTERVAL '1 day',
    'Small Steps Still Count as Movement',
    'Zechariah 4:10',
    'Do not look down on humble beginnings; steady faithfulness grows into lasting strength.',
    '{
      "NIV": "Never despise small, quiet starts—every faithful step you take today matters and is worth celebrating.",
      "ESV": "Do not dismiss the day of small beginnings; steady work in quiet seasons brings genuine joy.",
      "KJV": "For who hath despised the day of small things? for they shall rejoice, and shall see the plummet in the hand of Zerubbabel."
    }'::jsonb,
    'Social media loves highlight reels and overnight transformations. Nobody posts day four of building a new habit, day eleven of repairing a friendship, or the quiet Tuesday when you almost skipped reading your Bible altogether. Because we constantly compare our behind-the-scenes reality to somebody else''s curated finale, small progress can start to look invisible.

Yet Scripture celebrates the exact opposite rhythm. God rarely rushes character development. Just like roots grow underground long before a tree throws shade, spiritual maturity takes shape through ordinary choices repeated faithfully when nobody is clapping. A five-minute prayer before class, forgiving someone before bitterness sets in, choosing honesty when a shortcut looks easier—those moments might feel tiny, but they are shaping who you are becoming.

When you despise small beginnings, you usually quit before the momentum arrives. You tell yourself that if you can''t read ten chapters or fix your entire schedule tonight, it isn''t worth trying at all. Grace breaks that all-or-nothing trap. God does not grade your devotion on perfection; He delights in your willingness to show up again today.

Think about the areas of your life where you feel behind right now. Maybe it''s your career direction, your mental health, your community, or your spiritual consistency. Release the timeline pressure for a moment. What is one humble, repeatable step you can take in the next twenty-four hours? Do that single thing with intention, and leave the growth curve in God''s hands.

Celebration isn''t reserved for the finish line. Mark the small win of opening this app today. Acknowledge that choosing hope over cynicism counts. Consistency beats intensity every single time, and God is deeply present in every tiny step you take toward Him.

Prayer: Lord, help me stay faithful in the quiet days when progress feels slow. Teach me to celebrate small obedience and trust that You are working beneath the surface. Amen.',
    'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3',
    'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
    'What is one small, realistic habit you are proud of keeping alive right now?',
    ARRAY['growth', 'habits', 'grace'],
    (SELECT id FROM users WHERE email = 'admin@faithflow.app'),
    TRUE
  ),
  (
    CURRENT_DATE - INTERVAL '2 days',
    'You Were Never Meant to Carry It Solo',
    'Ecclesiastes 4:9-10',
    'Two walking together are stronger than one alone, because when one stumbles the other helps them up.',
    '{
      "NIV": "Walking with trusted friends multiplies strength; when one person trips, the other is right there to lift them back up.",
      "ESV": "Two are stronger than one because they share the work, and if either falls, their companion lifts them up.",
      "KJV": "Two are better than one; because they have a good reward for their labour. For if they fall, the one will lift up his fellow."
    }'::jsonb,
    'Hyper-independence sounds impressive until life gets genuinely heavy. Our culture often tells young adults that real maturity means handling everything privately, keeping your struggles tidy, and never needing backup. We swap quick reactions on stories and call it connection, yet plenty of people still walk through crowded campuses and workplaces feeling completely unseen.

From the very beginning, faith was designed as a team sport. God Himself exists in community, and He wired us to flourish when we share honest space with people who actually know our names, our quirks, and our prayer requests. Real friendship is not built on having identical opinions or effortless schedules—it is built on showing up when someone is running low on hope.

Sometimes the bravest spiritual move you can make isn''t figuring out a better answer alone; it''s sending the text that says, "Hey, this week has been a lot—could you pray for me?" That single message cracks open the isolation that drains your energy. When someone else carries part of the weight, you remember you are not the only person navigating doubts, transitions, or late-night worries.

And it works both ways. Right now, there is probably someone in your circle who looks totally fine on the outside while quietly hoping someone notices they are exhausted. A five-minute check-in, an invite to grab lunch, or leaving an encouraging comment in your prayer group can be the exact reminder God uses to lift them back up.

Don''t wait until you feel completely put together to join a group or lean into community. Authentic fellowship starts with open hands and ordinary honesty. Show up as you are, listen generously, and let yourself be known.

Prayer: Father, thank You for placing friends and community in my life. Give me the courage to ask for help when I need it and the attentiveness to lift someone else up today. Amen.',
    'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3',
    'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4',
    'Who is one person you can check in on or ask to pray with you this week?',
    ARRAY['community', 'friendship', 'encouragement'],
    (SELECT id FROM users WHERE email = 'admin@faithflow.app'),
    TRUE
  ),
  (
    CURRENT_DATE - INTERVAL '3 days',
    'Direction Over Perfection',
    'Proverbs 3:5-6',
    'Lean into God with your whole heart instead of relying solely on your own guesswork, and He will straighten your path.',
    '{
      "NIV": "Trust God completely instead of forcing every answer yourself; invite Him into every decision and He will guide your steps.",
      "ESV": "Rely on the Lord with all your heart and do not depend only on your own logic; acknowledge Him and He will make your paths clear.",
      "KJV": "Trust in the Lord with all thine heart; and lean not unto thine own understanding. In all thy ways acknowledge him, and he shall direct thy paths."
    }'::jsonb,
    'Making big decisions in your teens, twenties, or thirties can feel like trying to drive through dense fog with half-working headlights. Should I take this job? Should I switch majors? How do I know if this relationship is healthy? We crave a five-year roadmap guaranteed against wrong turns, yet most of the time clarity shows up one curve at a time.

Trusting God with your whole heart does not mean turning off your brain or refusing to plan. Wise planning is good stewardship. What Scripture gently warns against is the illusion that your own perspective is wide enough to guarantee the entire future. When you cling tightly to certainty, every unexpected delay feels like a catastrophe.

Inviting God into "all your ways" simply means bringing Him into the ordinary crossroads—the interviews, the budget spreadsheets, the awkward conversations, and the creative dreams. It shifts your question from "How do I avoid every mistake?" to "How can I walk faithfully with God right here?"

Think of GPS navigation. You don''t need to memorize every street between here and the coast before pulling out of the driveway; you just need to hear the next turn. Even when you take a detour, grace is more than capable of recalculating the route. God cares far more about the direction of your heart than the perfection of your résumé.

Take a breath today if you are waiting on an answer that hasn''t arrived yet. Waiting rooms are rarely wasted seasons. Keep doing the next good thing in front of you, seek wise counsel from people you trust, and hold your plans with open hands.

Prayer: Jesus, I want to follow Your direction more than my own comfort. Give me wisdom for the decision in front of me and steady trust while I wait for the next step. Amen.',
    'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3',
    'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4',
    'Where in your life right now do you feel the tension between planning ahead and trusting God with the outcome?',
    ARRAY['wisdom', 'purpose', 'trust'],
    (SELECT id FROM users WHERE email = 'admin@faithflow.app'),
    TRUE
  ),
  (
    CURRENT_DATE + INTERVAL '1 day',
    'Fresh Mercies for a Brand-New Morning',
    'Lamentations 3:22-23',
    'Compassion never runs dry; every single sunrise brings a fresh supply of mercy and faithfulness.',
    '{
      "NIV": "Unfailing love never runs out, and compassion resets fresh with every new morning.",
      "ESV": "Steadfast love never ceases and mercy never ends; they arrive brand new every morning.",
      "KJV": "It is of the Lord''s mercies that we are not consumed, because his compassions fail not. They are new every morning: great is thy faithfulness."
    }'::jsonb,
    'Have you ever wished you could hit a real-life reset button on yesterday? Maybe you spoke too sharply in an argument, procrastinated on something important, or simply felt spiritually distant for a few days. Guilt loves to convince us that yesterday''s stumble defines tomorrow''s ceiling.

The good news woven through Scripture is refreshingly simple: mercy runs on a daily reset. Just like your phone refreshes back to a full battery when plugged in overnight, God''s compassion does not expire when you miss the mark. You don''t have to earn back your seat at the table before praying again.

Notice how hopeful that rhythm is for a new generation learning to navigate burnout and self-criticism. You are allowed to learn from yesterday without moving in and living there. Repentance isn''t wallowing in shame—it is turning around, receiving grace, and stepping forward lighter than before.

When you wake up tomorrow, start with the assumption that God is glad to see you. He isn''t keeping a running tally waiting to disqualify you; He is offering a fresh slate and steady strength for the day ahead. Extend that same fresh mercy to the people around you who are still a work in progress too.

Let today be a clean chapter. Unpack the old regret, thank God for His faithfulness, and walk into the morning with quiet confidence that you are deeply loved.

Prayer: Merciful God, thank You that Your grace does not run out on my tough days. Help me receive Your fresh mercy today and share that same kindness with everyone I meet. Amen.',
    'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-5.mp3',
    'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerMeltdowns.mp4',
    'What is one thing from yesterday you are ready to release so you can receive a fresh start?',
    ARRAY['mercy', 'grace', 'renewal'],
    (SELECT id FROM users WHERE email = 'admin@faithflow.app'),
    TRUE
  )
ON CONFLICT (date) DO NOTHING;

-- Seed Worship Songs (original sample catalog with streaming links)
INSERT INTO worship_songs (title, artist, worship_style, duration_seconds, audio_url, cover_url, spotify_url, apple_music_url, is_recommended)
VALUES
  ('Morning Light Over Zion', 'Riverway Collective', 'Contemporary', 252, 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3', 'https://picsum.photos/seed/worship1/400/400', 'https://open.spotify.com/', 'https://music.apple.com/', TRUE),
  ('Still Waters (Unplugged)', 'Clara & Pines', 'Acoustic', 218, 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3', 'https://picsum.photos/seed/worship2/400/400', 'https://open.spotify.com/', 'https://music.apple.com/', TRUE),
  ('Quiet Room Interlude', 'Selah Beats', 'Lo-Fi Worship', 195, 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3', 'https://picsum.photos/seed/worship3/400/400', 'https://open.spotify.com/', 'https://music.apple.com/', TRUE),
  ('Rise Up With Joy', 'New Horizon Choir', 'Gospel', 284, 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3', 'https://picsum.photos/seed/worship4/400/400', 'https://open.spotify.com/', 'https://music.apple.com/', TRUE),
  ('Anchor in the Storm', 'Harbor Street Worship', 'Contemporary', 240, 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-5.mp3', 'https://picsum.photos/seed/worship5/400/400', 'https://open.spotify.com/', 'https://music.apple.com/', FALSE),
  ('Evening Hymn Refrain', 'Grace Chapel Strings', 'Hymns', 206, 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-6.mp3', 'https://picsum.photos/seed/worship6/400/400', 'https://open.spotify.com/', 'https://music.apple.com/', FALSE),
  ('Late Night Gratitude', 'Selah Beats', 'Lo-Fi Worship', 180, 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-7.mp3', 'https://picsum.photos/seed/worship7/400/400', 'https://open.spotify.com/', 'https://music.apple.com/', TRUE),
  ('Open Hands Session', 'Clara & Pines', 'Acoustic', 229, 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-8.mp3', 'https://picsum.photos/seed/worship8/400/400', 'https://open.spotify.com/', 'https://music.apple.com/', FALSE);

-- Seed Prayer Groups
INSERT INTO prayer_groups (name, description, category, created_by)
VALUES
  ('Campus & College Crew', 'Weekly prayer, exam week encouragement, and late-night check-ins for students.', 'Students', (SELECT id FROM users WHERE email = 'admin@faithflow.app')),
  ('Creative & Coffee', 'Artists, designers, musicians, and creators pursuing faith with honesty.', 'Young Adults', (SELECT id FROM users WHERE email = 'maya@faithflow.app')),
  ('7AM Prayer Runners', 'Start the morning grounded with short voice prayers and daily scripture prompts.', 'Prayer', (SELECT id FROM users WHERE email = 'jordan@faithflow.app'));

-- Seed Group Members
INSERT INTO group_members (group_id, user_id, role)
SELECT g.id, u.id, CASE WHEN g.created_by = u.id THEN 'leader' ELSE 'member' END
FROM prayer_groups g
JOIN users u ON u.email IN ('admin@faithflow.app', 'maya@faithflow.app', 'jordan@faithflow.app')
ON CONFLICT DO NOTHING;

-- Seed Group Messages
INSERT INTO group_messages (group_id, user_id, content)
VALUES
  ((SELECT id FROM prayer_groups WHERE name = 'Campus & College Crew' LIMIT 1), (SELECT id FROM users WHERE email = 'admin@faithflow.app'), 'Welcome everyone! Drop your prayer requests for the week here.'),
  ((SELECT id FROM prayer_groups WHERE name = 'Campus & College Crew' LIMIT 1), (SELECT id FROM users WHERE email = 'maya@faithflow.app'), 'Midterms are hitting hard this week—appreciating prayers for calm focus!'),
  ((SELECT id FROM prayer_groups WHERE name = 'Creative & Coffee' LIMIT 1), (SELECT id FROM users WHERE email = 'jordan@faithflow.app'), 'Found a new lo-fi worship playlist for deep work sessions today.');

-- Seed Group Challenges
INSERT INTO group_challenges (group_id, title, description, target_days, start_date, end_date, created_by)
VALUES
  ((SELECT id FROM prayer_groups WHERE name = 'Campus & College Crew' LIMIT 1), '7-Day Screen-Free Morning', 'Read the daily devotion before opening social media for 7 mornings straight.', 7, CURRENT_DATE, CURRENT_DATE + INTERVAL '7 days', (SELECT id FROM users WHERE email = 'admin@faithflow.app')),
  ((SELECT id FROM prayer_groups WHERE name = 'Creative & Coffee' LIMIT 1), '21-Day Gratitude Log', 'Write one line of gratitude in your devotion notes every day for 3 weeks.', 21, CURRENT_DATE - INTERVAL '3 days', CURRENT_DATE + INTERVAL '18 days', (SELECT id FROM users WHERE email = 'maya@faithflow.app'));

-- Seed Group Events
INSERT INTO group_events (group_id, title, description, event_date, location, created_by)
VALUES
  ((SELECT id FROM prayer_groups WHERE name = 'Campus & College Crew' LIMIT 1), 'Worship & Tacos Night', 'Acoustic worship circle followed by fellowship dinner.', NOW() + INTERVAL '4 days', 'Youth Lounge, Room 204', (SELECT id FROM users WHERE email = 'admin@faithflow.app')),
  ((SELECT id FROM prayer_groups WHERE name = '7AM Prayer Runners' LIMIT 1), 'Saturday Coffee & Prayer Walk', 'Easy 2-mile walk praying over our city together.', NOW() + INTERVAL '6 days', 'Riverside Park Pavilion', (SELECT id FROM users WHERE email = 'jordan@faithflow.app'));

-- Seed Comments & Prayer Requests for Today
INSERT INTO comments (devotion_id, user_id, content, tagged_usernames, likes_count)
VALUES
  ((SELECT id FROM devotions WHERE date = CURRENT_DATE), (SELECT id FROM users WHERE email = 'maya@faithflow.app'), 'Needed this reminder tonight. Muting my group chats after 10pm starting today!', ARRAY[]::TEXT[], 4),
  ((SELECT id FROM devotions WHERE date = CURRENT_DATE), (SELECT id FROM users WHERE email = 'jordan@faithflow.app'), '@maya_grace doing that challenge with you this week!', ARRAY['maya_grace'], 2);

INSERT INTO prayer_requests (devotion_id, user_id, content, is_anonymous, pray_count)
VALUES
  ((SELECT id FROM devotions WHERE date = CURRENT_DATE), (SELECT id FROM users WHERE email = 'maya@faithflow.app'), 'Praying for peace and clarity as I interview for my summer internship.', FALSE, 6),
  ((SELECT id FROM devotions WHERE date = CURRENT_DATE), (SELECT id FROM users WHERE email = 'jordan@faithflow.app'), 'Asking for wisdom in balancing work, school, and rest this semester.', TRUE, 4);

-- Seed Sample Playlist
INSERT INTO playlists (user_id, name, description)
VALUES
  ((SELECT id FROM users WHERE email = 'maya@faithflow.app'), 'Morning Study & Prayer', 'Calm acoustic and lo-fi tracks for daily devotions.');

INSERT INTO playlist_songs (playlist_id, song_id)
SELECT p.id, s.id
FROM playlists p
JOIN worship_songs s ON s.worship_style IN ('Lo-Fi Worship', 'Acoustic')
WHERE p.name = 'Morning Study & Prayer'
ON CONFLICT DO NOTHING;

-- Seed Achievement Badges
INSERT INTO user_badges (user_id, badge_key, badge_name, badge_description)
VALUES
  ((SELECT id FROM users WHERE email = 'maya@faithflow.app'), 'first_devotion', 'First Step', 'Completed your first daily devotion on FaithFlow.'),
  ((SELECT id FROM users WHERE email = 'admin@faithflow.app'), 'streak_7', '7-Day Rhythm', 'Completed devotions for 7 consecutive days.')
ON CONFLICT DO NOTHING;

-- Seed Announcements
INSERT INTO announcements (title, content, image_url, link_url, priority_level, visibility, is_active, published_at, expires_at, created_by)
VALUES
  (
    'Spring Youth Worship Night',
    'Join us this Friday at 7:00 PM for an acoustic worship evening, testimonies, and coffee fellowship in the Main Hall.',
    'https://picsum.photos/seed/rohi-worship-night/800/400',
    'https://rohiapp.org/events/worship-night',
    5,
    'all',
    TRUE,
    NOW() - INTERVAL '1 day',
    NOW() + INTERVAL '14 days',
    (SELECT id FROM users WHERE email = 'admin@faithflow.app')
  ),
  (
    'New 21-Day Psalms Reading Plan',
    'Start building a consistent daily scripture rhythm with our community reading plan starting next Monday.',
    'https://picsum.photos/seed/rohi-psalms-plan/800/400',
    'https://rohiapp.org/plans/psalms-21',
    3,
    'public',
    TRUE,
    NOW(),
    NOW() + INTERVAL '30 days',
    (SELECT id FROM users WHERE email = 'admin@faithflow.app')
  )
ON CONFLICT DO NOTHING;

-- Seed Media Platforms
INSERT INTO media_platforms (platform_name, platform_url, embed_code, metadata, is_active)
VALUES
  (
    'podcast',
    'https://feeds.rohiapp.org/daily-devotional.xml',
    '',
    '{"title": "RohiApp Daily Bread", "description": "Short daily Scripture reflections and prayers.", "cover_art": "https://picsum.photos/seed/rohi-podcast/400/400", "category_tags": ["devotional", "youth", "prayer"], "schedule": "daily-06:00"}'::jsonb,
    TRUE
  ),
  (
    'youtube',
    'https://www.youtube.com/@rohiappchurch',
    '<iframe width="560" height="315" src="https://www.youtube.com/embed/videoseries?list=PLexample" title="RohiApp YouTube Playlist" frameborder="0" allowfullscreen></iframe>',
    '{"privacy": "public", "thumbnail_url": "https://picsum.photos/seed/rohi-yt/640/360", "playlist_id": "PLexample"}'::jsonb,
    TRUE
  ),
  (
    'facebook',
    'https://www.facebook.com/rohiappchurch',
    '',
    '{"community_url": "https://www.facebook.com/groups/rohiapp", "event_sync": true, "schedule": "weekly"}'::jsonb,
    TRUE
  ),
  (
    'instagram',
    'https://www.instagram.com/rohiappchurch',
    '',
    '{"story_integration": true, "hashtags": ["#RohiApp", "#DailyDevotion", "#FaithFlow", "#GenZFaith"]}'::jsonb,
    TRUE
  )
ON CONFLICT DO NOTHING;

-- Seed Podcast Episodes
INSERT INTO podcast_episodes (title, description, audio_file_url, cover_image_url, category_tags, duration, publish_date, is_published, created_by)
VALUES
  (
    'Finding Peace in a Noisy World',
    'A 4-minute morning reflection on Philippians 4:6-7 with guided breathing and prayer.',
    'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
    'https://picsum.photos/seed/ep1/400/400',
    ARRAY['peace', 'prayer', 'anxiety'],
    252,
    NOW() - INTERVAL '1 day',
    TRUE,
    (SELECT id FROM users WHERE email = 'admin@faithflow.app')
  ),
  (
    'Building Habits That Last',
    'Practical ways to stay rooted in Scripture during busy college and work seasons.',
    'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3',
    'https://picsum.photos/seed/ep2/400/400',
    ARRAY['habits', 'growth'],
    218,
    NOW() + INTERVAL '2 days',
    FALSE,
    (SELECT id FROM users WHERE email = 'admin@faithflow.app')
  )
ON CONFLICT DO NOTHING;

-- Seed Social Links
INSERT INTO social_links (platform_name, url, icon_class, is_active, display_order)
VALUES
  ('youtube', 'https://www.youtube.com/@rohiappchurch', 'fab fa-youtube', TRUE, 1),
  ('facebook', 'https://www.facebook.com/rohiappchurch', 'fab fa-facebook', TRUE, 2),
  ('instagram', 'https://www.instagram.com/rohiappchurch', 'fab fa-instagram', TRUE, 3),
  ('twitter', 'https://x.com/rohiappchurch', 'fab fa-x-twitter', TRUE, 4)
ON CONFLICT DO NOTHING;

-- Seed Default System Settings
INSERT INTO system_settings (key, value)
VALUES
  (
    'branding',
    '{"app_name": "RohiApp", "logo_url": "/rohi-logo.png", "primary_color": "#009833", "secondary_color": "#006B24", "accent_color": "#D99B26"}'::jsonb
  ),
  (
    'notifications',
    '{"daily_push": true, "email_digest": true, "announcement_alerts": true, "quiet_hours_start": "22:00", "quiet_hours_end": "07:00"}'::jsonb
  ),
  (
    'maintenance',
    '{"enabled": false, "message": "RohiApp is undergoing scheduled maintenance. Please check back shortly."}'::jsonb
  ),
  (
    'backup',
    '{"schedule": "daily", "retention_days": 30, "time_utc": "02:00", "auto_enabled": true}'::jsonb
  ),
  (
    'security',
    '{"session_timeout_minutes": 60, "require_2fa_for_admins": false, "ip_allowlist": [], "max_login_attempts": 5}'::jsonb
  ),
  (
    'currency',
    '{"code": "GHS", "symbol": "₵", "locale": "en-GH", "label": "Ghanaian Cedi"}'::jsonb
  )
ON CONFLICT (key) DO NOTHING;
