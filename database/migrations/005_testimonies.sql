-- RohiApp Migration 005: Testimonies (anonymous or named) & Amen reactions

CREATE TABLE IF NOT EXISTS testimonies (
  id SERIAL PRIMARY KEY,
  user_id INT REFERENCES users(id) ON DELETE SET NULL,
  title VARCHAR(180) DEFAULT '',
  content TEXT NOT NULL,
  is_anonymous BOOLEAN NOT NULL DEFAULT FALSE,
  amen_count INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_testimonies_created ON testimonies(created_at DESC);

CREATE TABLE IF NOT EXISTS testimony_amens (
  id SERIAL PRIMARY KEY,
  testimony_id INT NOT NULL REFERENCES testimonies(id) ON DELETE CASCADE,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(testimony_id, user_id)
);
