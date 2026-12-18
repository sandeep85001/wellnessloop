-- Comprehensive customer health, diet & lifestyle profile columns + persistent workout set logs
ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS fitness_level TEXT NOT NULL DEFAULT 'beginner' CHECK (fitness_level IN ('beginner', 'intermediate', 'advanced')),
  ADD COLUMN IF NOT EXISTS sleep_hours TEXT NOT NULL DEFAULT '7_to_8' CHECK (sleep_hours IN ('under_6', '6_to_7', '7_to_8', 'over_8')),
  ADD COLUMN IF NOT EXISTS stress_level SMALLINT NOT NULL DEFAULT 5 CHECK (stress_level BETWEEN 1 AND 10),
  ADD COLUMN IF NOT EXISTS waist_cm NUMERIC(5,1) CHECK (waist_cm IS NULL OR (waist_cm BETWEEN 45 AND 200)),
  ADD COLUMN IF NOT EXISTS meals_per_day SMALLINT NOT NULL DEFAULT 4 CHECK (meals_per_day BETWEEN 3 AND 5),
  ADD COLUMN IF NOT EXISTS cuisine_preference TEXT NOT NULL DEFAULT 'balanced' CHECK (cuisine_preference IN ('balanced', 'indian', 'mediterranean', 'high_protein')),
  ADD COLUMN IF NOT EXISTS session_duration_minutes SMALLINT NOT NULL DEFAULT 45 CHECK (session_duration_minutes BETWEEN 15 AND 120),
  ADD COLUMN IF NOT EXISTS health_notes TEXT;

CREATE TABLE IF NOT EXISTS workout_logs (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
  profile_id BIGINT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  logged_on DATE NOT NULL DEFAULT CURRENT_DATE,
  day_key TEXT NOT NULL,
  exercise_name TEXT NOT NULL,
  sets_completed INTEGER NOT NULL CHECK (sets_completed BETWEEN 1 AND 20),
  reps_target TEXT NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_workout_logs_profile_date ON workout_logs(profile_id, logged_on DESC);
