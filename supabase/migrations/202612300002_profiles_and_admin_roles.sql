-- ============================================================================
-- Migration 0002: Profiles, Admin Roles, Auth Sync & Safe Public View
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL CHECK (char_length(trim(full_name)) >= 2),
  avatar_url text,
  email text NOT NULL,
  phone text,
  phone_verified boolean NOT NULL DEFAULT false,
  email_verified boolean NOT NULL DEFAULT false,
  gender text CHECK (gender IN ('male', 'female', 'other', 'prefer_not_to_say') OR gender IS NULL),
  date_of_birth date CHECK (date_of_birth IS NULL OR date_of_birth <= (CURRENT_DATE - INTERVAL '18 years')),
  city text,
  bio text CHECK (bio IS NULL OR char_length(bio) <= 500),
  verification_status public.verification_status NOT NULL DEFAULT 'unverified',
  verification_notes text,
  is_suspended boolean NOT NULL DEFAULT false,
  suspension_reason text,
  average_rating numeric(3,2) NOT NULL DEFAULT 0.00 CHECK (average_rating >= 0 AND average_rating <= 5),
  total_reviews integer NOT NULL DEFAULT 0 CHECK (total_reviews >= 0),
  completed_rides_count integer NOT NULL DEFAULT 0 CHECK (completed_rides_count >= 0),
  cancellation_count integer NOT NULL DEFAULT 0 CHECK (cancellation_count >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_profiles_city ON public.profiles (city);
CREATE INDEX IF NOT EXISTS idx_profiles_verification_status ON public.profiles (verification_status);
CREATE INDEX IF NOT EXISTS idx_profiles_is_suspended ON public.profiles (is_suspended);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Admin roles table
CREATE TABLE IF NOT EXISTS public.admin_roles (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  role public.admin_role_type NOT NULL DEFAULT 'moderator',
  granted_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_admin_roles_updated_at
  BEFORE UPDATE ON public.admin_roles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Security helper: verify caller is an active, non-suspended admin
CREATE OR REPLACE FUNCTION public.is_admin(p_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_roles ar
    JOIN public.profiles p ON p.id = ar.user_id
    WHERE ar.user_id = p_user_id
      AND p.is_suspended = false
  );
$$;

CREATE OR REPLACE FUNCTION public.has_admin_role(
  p_roles public.admin_role_type[],
  p_user_id uuid DEFAULT auth.uid()
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_roles ar
    JOIN public.profiles p ON p.id = ar.user_id
    WHERE ar.user_id = p_user_id
      AND ar.role = ANY(p_roles)
      AND p.is_suspended = false
  );
$$;

-- Prevent regular users from mutating protected profile fields directly
CREATE OR REPLACE FUNCTION public.guard_profile_sensitive_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Allow privileged DB sessions (triggers/service_role/postgres) & verified admins
  IF auth.uid() IS NULL OR current_setting('role', true) = 'service_role' OR public.is_admin(auth.uid()) THEN
    RETURN NEW;
  END IF;

  IF NEW.verification_status IS DISTINCT FROM OLD.verification_status
     OR NEW.verification_notes IS DISTINCT FROM OLD.verification_notes
     OR NEW.is_suspended IS DISTINCT FROM OLD.is_suspended
     OR NEW.suspension_reason IS DISTINCT FROM OLD.suspension_reason
     OR NEW.average_rating IS DISTINCT FROM OLD.average_rating
     OR NEW.total_reviews IS DISTINCT FROM OLD.total_reviews
     OR NEW.completed_rides_count IS DISTINCT FROM OLD.completed_rides_count
     OR NEW.cancellation_count IS DISTINCT FROM OLD.cancellation_count
     OR NEW.phone_verified IS DISTINCT FROM OLD.phone_verified
     OR NEW.email_verified IS DISTINCT FROM OLD.email_verified
     OR NEW.email IS DISTINCT FROM OLD.email THEN
    RAISE EXCEPTION 'Forbidden: protected profile fields cannot be modified directly';
  END IF;

  -- If user changes phone number, require re-verification
  IF NEW.phone IS DISTINCT FROM OLD.phone THEN
    NEW.phone_verified = false;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_guard_profile_sensitive_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_sensitive_columns();

-- Auto-create profile when a user signs up in auth.users
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_name text;
BEGIN
  v_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
    split_part(COALESCE(NEW.email, 'SafarSaathi User'), '@', 1)
  );
  IF char_length(v_name) < 2 THEN
    v_name := 'SafarSaathi User';
  END IF;

  INSERT INTO public.profiles (
    id,
    full_name,
    email,
    phone,
    email_verified,
    city
  )
  VALUES (
    NEW.id,
    v_name,
    COALESCE(NEW.email, ''),
    NULLIF(trim(NEW.raw_user_meta_data ->> 'phone'), ''),
    NEW.email_confirmed_at IS NOT NULL,
    NULLIF(trim(NEW.raw_user_meta_data ->> 'city'), '')
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- Sync email verification & email changes from auth.users
CREATE OR REPLACE FUNCTION public.handle_auth_user_updated()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.profiles
  SET
    email = COALESCE(NEW.email, email),
    email_verified = (NEW.email_confirmed_at IS NOT NULL),
    updated_at = now()
  WHERE id = NEW.id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_updated ON auth.users;
CREATE TRIGGER on_auth_user_updated
  AFTER UPDATE OF email, email_confirmed_at ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_auth_user_updated();

-- Safe public profile projection (never exposes email, phone, DOB, or suspension notes)
CREATE OR REPLACE VIEW public.public_provider_profiles AS
SELECT
  id,
  full_name,
  avatar_url,
  city,
  verification_status,
  average_rating,
  total_reviews,
  completed_rides_count,
  created_at
FROM public.profiles
WHERE is_suspended = false;
