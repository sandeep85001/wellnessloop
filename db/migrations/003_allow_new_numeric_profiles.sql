-- Existing rows retain their legacy UUID. New numeric-ID profiles do not need one.
BEGIN;
ALTER TABLE public.profiles ALTER COLUMN legacy_uuid DROP NOT NULL;
COMMIT;
