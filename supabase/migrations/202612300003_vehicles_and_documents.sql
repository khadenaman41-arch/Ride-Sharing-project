-- ============================================================================
-- Migration 0003: Vehicles and Vehicle Documents
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.vehicles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  vehicle_type public.vehicle_type NOT NULL,
  registration_number text NOT NULL,
  manufacturer text NOT NULL CHECK (char_length(trim(manufacturer)) >= 2),
  model text NOT NULL CHECK (char_length(trim(model)) >= 1),
  color text,
  year integer CHECK (year IS NULL OR (year >= 1995 AND year <= EXTRACT(YEAR FROM now())::integer + 1)),
  max_passenger_capacity integer NOT NULL,
  insurance_policy_number text,
  insurance_expiry date,
  photo_url text,
  verification_status public.verification_status NOT NULL DEFAULT 'pending',
  rejection_reason text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_vehicles_registration_number UNIQUE (registration_number),
  CONSTRAINT chk_vehicle_capacity_by_type CHECK (
    (vehicle_type = 'bike' AND max_passenger_capacity = 1)
    OR (vehicle_type = 'car' AND max_passenger_capacity BETWEEN 1 AND 6)
  )
);

CREATE INDEX IF NOT EXISTS idx_vehicles_owner_id ON public.vehicles (owner_id);
CREATE INDEX IF NOT EXISTS idx_vehicles_verification_status ON public.vehicles (verification_status);

CREATE TRIGGER trg_vehicles_updated_at
  BEFORE UPDATE ON public.vehicles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Normalize registration number & guard verification_status
CREATE OR REPLACE FUNCTION public.guard_vehicle_mutations()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.registration_number := upper(regexp_replace(trim(NEW.registration_number), '\s+', '', 'g'));

  IF TG_OP = 'INSERT' THEN
    IF auth.uid() IS NOT NULL AND current_setting('role', true) <> 'service_role' AND NOT public.is_admin(auth.uid()) THEN
      NEW.verification_status := 'pending';
      NEW.rejection_reason := NULL;
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF auth.uid() IS NOT NULL AND current_setting('role', true) <> 'service_role' AND NOT public.is_admin(auth.uid()) THEN
      IF NEW.verification_status IS DISTINCT FROM OLD.verification_status
         OR NEW.rejection_reason IS DISTINCT FROM OLD.rejection_reason
         OR NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN
        RAISE EXCEPTION 'Forbidden: vehicle verification status cannot be changed directly';
      END IF;

      -- Editing core registration details resets verification to pending
      IF NEW.registration_number IS DISTINCT FROM OLD.registration_number
         OR NEW.vehicle_type IS DISTINCT FROM OLD.vehicle_type
         OR NEW.max_passenger_capacity IS DISTINCT FROM OLD.max_passenger_capacity THEN
        NEW.verification_status := 'pending';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_guard_vehicle_mutations
  BEFORE INSERT OR UPDATE ON public.vehicles
  FOR EACH ROW EXECUTE FUNCTION public.guard_vehicle_mutations();

-- Vehicle documents (private storage paths)
CREATE TABLE IF NOT EXISTS public.vehicle_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id uuid NOT NULL REFERENCES public.vehicles(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  doc_type public.vehicle_doc_type NOT NULL,
  storage_path text NOT NULL,
  document_number text,
  expiry_date date,
  verification_status public.verification_status NOT NULL DEFAULT 'pending',
  reviewer_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewer_notes text,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_vehicle_doc_type UNIQUE (vehicle_id, doc_type)
);

CREATE INDEX IF NOT EXISTS idx_vehicle_documents_vehicle_id ON public.vehicle_documents (vehicle_id);
CREATE INDEX IF NOT EXISTS idx_vehicle_documents_status ON public.vehicle_documents (verification_status);

CREATE TRIGGER trg_vehicle_documents_updated_at
  BEFORE UPDATE ON public.vehicle_documents
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.guard_vehicle_document_mutations()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_vehicle_owner uuid;
BEGIN
  SELECT owner_id INTO v_vehicle_owner FROM public.vehicles WHERE id = NEW.vehicle_id;
  IF v_vehicle_owner IS NULL THEN
    RAISE EXCEPTION 'Vehicle not found';
  END IF;

  IF NEW.owner_id IS DISTINCT FROM v_vehicle_owner THEN
    RAISE EXCEPTION 'Document owner must match vehicle owner';
  END IF;

  IF auth.uid() IS NOT NULL AND current_setting('role', true) <> 'service_role' AND NOT public.is_admin(auth.uid()) THEN
    IF TG_OP = 'INSERT' THEN
      NEW.verification_status := 'pending';
      NEW.reviewer_id := NULL;
      NEW.reviewer_notes := NULL;
      NEW.reviewed_at := NULL;
    ELSIF TG_OP = 'UPDATE' THEN
      IF NEW.verification_status IS DISTINCT FROM OLD.verification_status
         OR NEW.reviewer_id IS DISTINCT FROM OLD.reviewer_id
         OR NEW.reviewer_notes IS DISTINCT FROM OLD.reviewer_notes
         OR NEW.reviewed_at IS DISTINCT FROM OLD.reviewed_at THEN
        RAISE EXCEPTION 'Forbidden: document verification fields cannot be modified directly';
      END IF;
      IF NEW.storage_path IS DISTINCT FROM OLD.storage_path THEN
        NEW.verification_status := 'pending';
        NEW.reviewer_id := NULL;
        NEW.reviewer_notes := NULL;
        NEW.reviewed_at := NULL;
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_guard_vehicle_document_mutations
  BEFORE INSERT OR UPDATE ON public.vehicle_documents
  FOR EACH ROW EXECUTE FUNCTION public.guard_vehicle_document_mutations();
