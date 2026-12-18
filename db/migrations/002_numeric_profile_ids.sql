-- Upgrade UUID profile keys to numeric, sequence-backed IDs without losing saved rows.
-- Apply this after 001_profiles_and_fitness.sql and while the API is stopped.
BEGIN;

DO $$
DECLARE
    profile_id_type TEXT;
BEGIN
    SELECT data_type
      INTO profile_id_type
      FROM information_schema.columns
     WHERE table_schema = 'public'
       AND table_name = 'profiles'
       AND column_name = 'id';

    IF profile_id_type = 'uuid' THEN
        ALTER TABLE public.profiles ADD COLUMN profile_number BIGINT;
        CREATE SEQUENCE public.profiles_profile_number_seq;
        ALTER SEQUENCE public.profiles_profile_number_seq OWNED BY public.profiles.profile_number;
        ALTER TABLE public.profiles
            ALTER COLUMN profile_number SET DEFAULT nextval('public.profiles_profile_number_seq'::regclass);
        UPDATE public.profiles
           SET profile_number = nextval('public.profiles_profile_number_seq'::regclass)
         WHERE profile_number IS NULL;
        ALTER TABLE public.profiles ALTER COLUMN profile_number SET NOT NULL;
        ALTER TABLE public.profiles
            ADD CONSTRAINT profiles_profile_number_key UNIQUE (profile_number);

        ALTER TABLE public.fitness_assessments ADD COLUMN profile_number BIGINT;
        UPDATE public.fitness_assessments AS assessment
           SET profile_number = profile.profile_number
          FROM public.profiles AS profile
         WHERE assessment.profile_id = profile.id;
        ALTER TABLE public.fitness_assessments ALTER COLUMN profile_number SET NOT NULL;
        ALTER TABLE public.fitness_assessments
            ADD CONSTRAINT fitness_assessments_profile_number_fkey
            FOREIGN KEY (profile_number) REFERENCES public.profiles(profile_number) ON DELETE CASCADE;

        ALTER TABLE public.fitness_assessments
            DROP CONSTRAINT fitness_assessments_profile_id_fkey;
        ALTER TABLE public.profiles DROP CONSTRAINT profiles_pkey;
        ALTER TABLE public.profiles RENAME COLUMN id TO legacy_uuid;
        ALTER TABLE public.profiles RENAME COLUMN profile_number TO id;
        ALTER TABLE public.fitness_assessments
            DROP CONSTRAINT fitness_assessments_profile_number_fkey;
        ALTER TABLE public.profiles DROP CONSTRAINT profiles_profile_number_key;
        ALTER TABLE public.profiles ADD CONSTRAINT profiles_pkey PRIMARY KEY (id);
        ALTER TABLE public.profiles
            ADD CONSTRAINT profiles_legacy_uuid_key UNIQUE (legacy_uuid);
        ALTER TABLE public.profiles ALTER COLUMN legacy_uuid DROP NOT NULL;

        ALTER TABLE public.fitness_assessments DROP COLUMN profile_id;
        ALTER TABLE public.fitness_assessments RENAME COLUMN profile_number TO profile_id;
        ALTER TABLE public.fitness_assessments
            ADD CONSTRAINT fitness_assessments_profile_id_fkey
            FOREIGN KEY (profile_id) REFERENCES public.profiles(id) ON DELETE CASCADE;
    ELSIF profile_id_type IS DISTINCT FROM 'bigint' THEN
        RAISE EXCEPTION 'Expected profiles.id to be uuid or bigint; found %', profile_id_type;
    END IF;
END $$;

COMMIT;
