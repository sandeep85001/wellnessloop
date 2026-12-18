-- Add persistent hydration targets and reminder preferences per wellness profile.
ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS water_goal_glasses INTEGER NOT NULL DEFAULT 8 CHECK (water_goal_glasses BETWEEN 4 AND 20),
  ADD COLUMN IF NOT EXISTS water_reminder_minutes INTEGER NOT NULL DEFAULT 60 CHECK (water_reminder_minutes IN (0, 30, 45, 60, 90, 120)),
  ADD COLUMN IF NOT EXISTS notifications_enabled BOOLEAN NOT NULL DEFAULT FALSE;
