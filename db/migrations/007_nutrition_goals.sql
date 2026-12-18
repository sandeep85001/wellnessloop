-- Optional user-selected nutrition targets for the daily plan.
BEGIN;

ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS target_weight_kg NUMERIC(6,2),
    ADD COLUMN IF NOT EXISTS protein_target_g SMALLINT;

DO $$ BEGIN
    ALTER TABLE public.profiles ADD CONSTRAINT profiles_target_weight_check
        CHECK (target_weight_kg IS NULL OR target_weight_kg BETWEEN 30 AND 300);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
    ALTER TABLE public.profiles ADD CONSTRAINT profiles_protein_target_check
        CHECK (protein_target_g IS NULL OR protein_target_g BETWEEN 20 AND 250);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

COMMIT;
