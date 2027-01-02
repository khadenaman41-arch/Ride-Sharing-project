-- Add username (User ID) column to public.profiles for User ID / Email / Phone login
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS username text;

-- Backfill existing profiles with a valid lowercase unique username derived from email prefix
WITH candidates AS (
  SELECT
    id,
    CASE
      WHEN char_length(regexp_replace(lower(split_part(email, '@', 1)), '[^a-z0-9._-]', '', 'g')) >= 3
        THEN left(regexp_replace(lower(split_part(email, '@', 1)), '[^a-z0-9._-]', '', 'g'), 24)
      ELSE 'user_' || left(replace(id::text, '-', ''), 8)
    END AS base_name,
    row_number() OVER (
      PARTITION BY
        CASE
          WHEN char_length(regexp_replace(lower(split_part(email, '@', 1)), '[^a-z0-9._-]', '', 'g')) >= 3
            THEN left(regexp_replace(lower(split_part(email, '@', 1)), '[^a-z0-9._-]', '', 'g'), 24)
          ELSE 'user_' || left(replace(id::text, '-', ''), 8)
        END
      ORDER BY created_at, id
    ) AS rn
  FROM public.profiles
  WHERE username IS NULL
)
UPDATE public.profiles p
SET username = CASE WHEN c.rn = 1 THEN c.base_name ELSE c.base_name || '_' || c.rn::text END
FROM candidates c
WHERE p.id = c.id;

-- Enforce username format (3-30 chars, lowercase letters, digits, dot, underscore, hyphen)
DO $$ BEGIN
  ALTER TABLE public.profiles
    ADD CONSTRAINT chk_profiles_username_format
    CHECK (username IS NULL OR username ~ '^[a-z0-9._-]{3,30}$');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Unique case-insensitive username index
CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_username_unique
  ON public.profiles (lower(username))
  WHERE username IS NOT NULL;

-- Unique normalized 10-digit phone index so phone login always resolves unambiguously
CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_phone_digits_unique
  ON public.profiles (right(regexp_replace(phone, '[^0-9]', '', 'g'), 10))
  WHERE phone IS NOT NULL AND length(regexp_replace(phone, '[^0-9]', '', 'g')) >= 10;

-- Update handle_new_auth_user trigger to store normalized username on signup
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_name text;
  v_username text;
BEGIN
  v_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
    split_part(COALESCE(NEW.email, 'SafarSaathi User'), '@', 1)
  );
  IF char_length(v_name) < 2 THEN
    v_name := 'SafarSaathi User';
  END IF;

  v_username := lower(NULLIF(trim(NEW.raw_user_meta_data ->> 'username'), ''));
  IF v_username IS NOT NULL AND v_username !~ '^[a-z0-9._-]{3,30}$' THEN
    v_username := NULL;
  END IF;

  INSERT INTO public.profiles (
    id,
    username,
    full_name,
    email,
    phone,
    email_verified,
    city
  )
  VALUES (
    NEW.id,
    v_username,
    v_name,
    COALESCE(NEW.email, ''),
    NULLIF(trim(NEW.raw_user_meta_data ->> 'phone'), ''),
    NEW.email_confirmed_at IS NOT NULL,
    NULLIF(trim(NEW.raw_user_meta_data ->> 'city'), '')
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$function$;
