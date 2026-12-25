-- RohiApp Migration 004: Sermon Notes, Church Calendar & Reminders,
-- Paystack Donations, Church Info & Paystack Config

CREATE TABLE IF NOT EXISTS sermon_notes (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(200) NOT NULL,
  preacher VARCHAR(120) DEFAULT '',
  sermon_date DATE DEFAULT CURRENT_DATE,
  scripture_ref VARCHAR(120) DEFAULT '',
  content TEXT NOT NULL DEFAULT '',
  tags TEXT[] DEFAULT '{}',
  is_pinned BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sermon_notes_user_date
  ON sermon_notes(user_id, is_pinned DESC, sermon_date DESC);

CREATE TABLE IF NOT EXISTS church_events (
  id SERIAL PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  description TEXT DEFAULT '',
  category VARCHAR(40) NOT NULL DEFAULT 'service'
    CHECK (category IN ('service','youth','prayer','outreach','conference','special')),
  location VARCHAR(200) DEFAULT '',
  event_date DATE NOT NULL,
  start_time VARCHAR(20) DEFAULT '09:00',
  end_time VARCHAR(20) DEFAULT '',
  is_featured BOOLEAN DEFAULT FALSE,
  is_published BOOLEAN DEFAULT TRUE,
  created_by INT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_church_events_date
  ON church_events(event_date ASC, start_time ASC);

CREATE TABLE IF NOT EXISTS church_event_reminders (
  id SERIAL PRIMARY KEY,
  event_id INT NOT NULL REFERENCES church_events(id) ON DELETE CASCADE,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  remind_before_minutes INT NOT NULL DEFAULT 60
    CHECK (remind_before_minutes BETWEEN 5 AND 10080),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(event_id, user_id)
);

CREATE TABLE IF NOT EXISTS donations (
  id SERIAL PRIMARY KEY,
  user_id INT REFERENCES users(id) ON DELETE SET NULL,
  donor_name VARCHAR(150) NOT NULL,
  donor_email VARCHAR(200) NOT NULL,
  amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  amount_minor INT NOT NULL CHECK (amount_minor > 0),
  currency VARCHAR(10) NOT NULL DEFAULT 'GHS',
  category VARCHAR(80) NOT NULL DEFAULT 'Offering',
  note TEXT DEFAULT '',
  reference VARCHAR(120) NOT NULL UNIQUE,
  status VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','success','failed')),
  channel VARCHAR(40),
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_donations_status_created
  ON donations(status, created_at DESC);

-- Default church_info & paystack system settings
INSERT INTO system_settings (key, value)
VALUES
  (
    'church_info',
    '{
      "name": "Rohi Fellowship Church",
      "tagline": "Raising a Spirit-led generation rooted in Scripture",
      "about": "We are a vibrant, welcoming community passionate about daily devotion, authentic worship, and serving our city with the love of Christ.",
      "address": "14 Independence Avenue, Osu, Accra, Ghana",
      "latitude": 5.5600,
      "longitude": -0.1816,
      "map_query": "Osu, Accra, Ghana",
      "phone": "+233 30 200 1234",
      "whatsapp": "+233502001234",
      "email": "hello@rohiapp.church",
      "service_times": "Sundays 8:00 AM & 10:30 AM • Wednesdays 6:30 PM (Bible Study)",
      "website": "https://rohiapp.pages.dev"
    }'::jsonb
  ),
  (
    'paystack',
    '{
      "enabled": false,
      "test_mode": true,
      "public_key": "",
      "secret_key": "",
      "categories": ["Tithe", "Offering", "Missions", "Building Fund", "Welfare"],
      "preset_amounts": [20, 50, 100, 200, 500]
    }'::jsonb
  )
ON CONFLICT (key) DO NOTHING;

-- Seed 4 upcoming church events if table is empty
INSERT INTO church_events (title, description, category, location, event_date, start_time, end_time, is_featured, is_published)
SELECT * FROM (
  VALUES
    (
      'Sunday Celebration Service',
      'Join us for vibrant worship, an inspiring word from Scripture, and fellowship with the church family.',
      'service',
      'Main Sanctuary, Osu, Accra',
      CURRENT_DATE + 3,
      '09:00',
      '11:30',
      TRUE,
      TRUE
    ),
    (
      'Midweek Prayer & Bible Study',
      'An evening of guided prayer, Scripture reflection, and open discussion in a welcoming atmosphere.',
      'prayer',
      'Fellowship Hall & Online',
      CURRENT_DATE + 6,
      '18:30',
      '20:00',
      FALSE,
      TRUE
    ),
    (
      'Gen-Z Worship Night',
      'Acoustic and smooth jazz worship, testimonies, and community hangout for young adults.',
      'youth',
      'Youth Chapel, Osu, Accra',
      CURRENT_DATE + 10,
      '19:00',
      '21:30',
      TRUE,
      TRUE
    ),
    (
      'Community Outreach Saturday',
      'Serving our neighborhood with food packs, prayer support, and practical love.',
      'outreach',
      'Church Courtyard Meeting Point',
      CURRENT_DATE + 14,
      '08:00',
      '12:00',
      FALSE,
      TRUE
    )
) AS v(title, description, category, location, event_date, start_time, end_time, is_featured, is_published)
WHERE NOT EXISTS (SELECT 1 FROM church_events LIMIT 1);
