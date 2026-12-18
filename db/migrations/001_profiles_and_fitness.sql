CREATE TABLE IF NOT EXISTS profiles (
    id UUID PRIMARY KEY,
    display_name VARCHAR(40),
    age_years SMALLINT CHECK (age_years IS NULL OR age_years BETWEEN 18 AND 100),
    height_cm NUMERIC(5, 2) CHECK (height_cm IS NULL OR height_cm BETWEEN 100 AND 250),
    weight_kg NUMERIC(6, 2) CHECK (weight_kg IS NULL OR weight_kg BETWEEN 30 AND 300),
    goal VARCHAR(32) NOT NULL CHECK (goal IN ('build_habits','improve_stamina','build_strength','balanced_meals','support_weight_goal')),
    diet_style VARCHAR(24) NOT NULL CHECK (diet_style IN ('no_preference','vegetarian','vegan','pescatarian')),
    allergies TEXT,
    training_place VARCHAR(16) NOT NULL CHECK (training_place IN ('home','gym','mixed','outdoors')),
    training_days SMALLINT NOT NULL CHECK (training_days BETWEEN 2 AND 5),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS fitness_assessments (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    walk_distance_km NUMERIC(7, 3),
    walk_duration_minutes NUMERIC(8, 2),
    push_up_count SMALLINT CHECK (push_up_count IS NULL OR push_up_count BETWEEN 0 AND 1000),
    sit_to_stand_count SMALLINT CHECK (sit_to_stand_count IS NULL OR sit_to_stand_count BETWEEN 0 AND 1000),
    average_speed_kmh NUMERIC(6, 2),
    pace_minutes_per_km NUMERIC(7, 2),
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK ((walk_distance_km IS NULL AND walk_duration_minutes IS NULL) OR (walk_distance_km > 0 AND walk_duration_minutes > 0))
);

CREATE INDEX IF NOT EXISTS fitness_assessments_profile_recorded_idx
    ON fitness_assessments (profile_id, recorded_at DESC);
