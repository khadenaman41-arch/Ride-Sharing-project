-- ============================================================================
-- Migration 0004: Rides and Intermediate Ride Stops
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.rides (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  vehicle_id uuid NOT NULL REFERENCES public.vehicles(id) ON DELETE RESTRICT,
  origin_name text NOT NULL CHECK (char_length(trim(origin_name)) >= 2),
  origin_lat double precision NOT NULL CHECK (origin_lat BETWEEN -90 AND 90),
  origin_lng double precision NOT NULL CHECK (origin_lng BETWEEN -180 AND 180),
  destination_name text NOT NULL CHECK (char_length(trim(destination_name)) >= 2),
  destination_lat double precision NOT NULL CHECK (destination_lat BETWEEN -90 AND 90),
  destination_lng double precision NOT NULL CHECK (destination_lng BETWEEN -180 AND 180),
  pickup_location text NOT NULL CHECK (char_length(trim(pickup_location)) >= 2),
  departure_at timestamptz NOT NULL,
  estimated_duration_mins integer CHECK (estimated_duration_mins IS NULL OR estimated_duration_mins > 0),
  total_seats integer NOT NULL CHECK (total_seats BETWEEN 1 AND 6),
  available_seats integer NOT NULL CHECK (available_seats >= 0 AND available_seats <= total_seats),
  price_per_seat numeric(10,2) NOT NULL CHECK (price_per_seat >= 0 AND price_per_seat <= 50000),
  luggage_policy text NOT NULL DEFAULT 'Small backpack allowed',
  instructions text CHECK (instructions IS NULL OR char_length(instructions) <= 1000),
  helmet_provided boolean NOT NULL DEFAULT false,
  status public.ride_status NOT NULL DEFAULT 'active',
  cancellation_reason text,
  cancelled_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_rides_provider_id ON public.rides (provider_id);
CREATE INDEX IF NOT EXISTS idx_rides_status_departure ON public.rides (status, departure_at);
CREATE INDEX IF NOT EXISTS idx_rides_origin_coords ON public.rides (origin_lat, origin_lng);
CREATE INDEX IF NOT EXISTS idx_rides_dest_coords ON public.rides (destination_lat, destination_lng);

CREATE TRIGGER trg_rides_updated_at
  BEFORE UPDATE ON public.rides
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.ride_stops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ride_id uuid NOT NULL REFERENCES public.rides(id) ON DELETE CASCADE,
  stop_order integer NOT NULL CHECK (stop_order >= 1),
  location_name text NOT NULL CHECK (char_length(trim(location_name)) >= 2),
  lat double precision NOT NULL CHECK (lat BETWEEN -90 AND 90),
  lng double precision NOT NULL CHECK (lng BETWEEN -180 AND 180),
  estimated_arrival_offset_mins integer CHECK (estimated_arrival_offset_mins IS NULL OR estimated_arrival_offset_mins >= 0),
  price_from_origin numeric(10,2) CHECK (price_from_origin IS NULL OR price_from_origin >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_ride_stop_order UNIQUE (ride_id, stop_order)
);

CREATE INDEX IF NOT EXISTS idx_ride_stops_ride_id ON public.ride_stops (ride_id);
CREATE INDEX IF NOT EXISTS idx_ride_stops_coords ON public.ride_stops (lat, lng);

-- Validate provider + vehicle eligibility and bike/car seat caps
CREATE OR REPLACE FUNCTION public.validate_ride_before_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile RECORD;
  v_vehicle RECORD;
BEGIN
  SELECT verification_status, is_suspended
    INTO v_profile
  FROM public.profiles
  WHERE id = NEW.provider_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Provider profile not found';
  END IF;

  IF v_profile.is_suspended THEN
    RAISE EXCEPTION 'Suspended accounts cannot publish or modify rides';
  END IF;

  SELECT owner_id, vehicle_type, max_passenger_capacity, verification_status, is_active
    INTO v_vehicle
  FROM public.vehicles
  WHERE id = NEW.vehicle_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Vehicle not found';
  END IF;

  IF v_vehicle.owner_id <> NEW.provider_id THEN
    RAISE EXCEPTION 'Vehicle does not belong to the ride provider';
  END IF;

  IF NOT v_vehicle.is_active THEN
    RAISE EXCEPTION 'Inactive vehicle cannot be used for rides';
  END IF;

  IF NEW.total_seats > v_vehicle.max_passenger_capacity THEN
    RAISE EXCEPTION 'Seats exceed vehicle passenger capacity (%)', v_vehicle.max_passenger_capacity;
  END IF;

  IF v_vehicle.vehicle_type = 'bike' AND NEW.total_seats > 1 THEN
    RAISE EXCEPTION 'Bike rides can offer at most 1 passenger seat';
  END IF;

  -- Non-draft rides require verified profile and verified vehicle
  IF NEW.status <> 'draft' THEN
    IF v_profile.verification_status <> 'verified' THEN
      RAISE EXCEPTION 'Only verified users can publish active rides';
    END IF;
    IF v_vehicle.verification_status <> 'verified' THEN
      RAISE EXCEPTION 'Only verified vehicles can be used for active rides';
    END IF;
  END IF;

  IF TG_OP = 'INSERT' AND NEW.available_seats IS NULL THEN
    NEW.available_seats := NEW.total_seats;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validate_ride_before_write
  BEFORE INSERT OR UPDATE ON public.rides
  FOR EACH ROW EXECUTE FUNCTION public.validate_ride_before_write();
