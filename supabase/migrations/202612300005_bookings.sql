-- ============================================================================
-- Migration 0005: Bookings and Pickup OTP Security Table
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ride_id uuid NOT NULL REFERENCES public.rides(id) ON DELETE CASCADE,
  passenger_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  stop_id uuid REFERENCES public.ride_stops(id) ON DELETE SET NULL,
  seats_requested integer NOT NULL CHECK (seats_requested BETWEEN 1 AND 6),
  total_amount numeric(10,2) NOT NULL CHECK (total_amount >= 0),
  pickup_note text CHECK (pickup_note IS NULL OR char_length(pickup_note) <= 300),
  status public.booking_status NOT NULL DEFAULT 'pending',
  ride_otp_hash text,
  otp_verified_at timestamptz,
  cancelled_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  cancellation_reason text,
  cancelled_at timestamptz,
  accepted_at timestamptz,
  rejected_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_bookings_ride_id ON public.bookings (ride_id);
CREATE INDEX IF NOT EXISTS idx_bookings_passenger_id ON public.bookings (passenger_id);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON public.bookings (status);

-- Prevent duplicate active or pending bookings for the same passenger on the same ride
CREATE UNIQUE INDEX IF NOT EXISTS idx_bookings_unique_active_passenger
  ON public.bookings (ride_id, passenger_id)
  WHERE status IN ('pending', 'accepted');

CREATE TRIGGER trg_bookings_updated_at
  BEFORE UPDATE ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Passenger-only table for viewing their plaintext 4-digit Ride OTP (provider verifies via RPC)
CREATE TABLE IF NOT EXISTS public.booking_pickup_otps (
  booking_id uuid PRIMARY KEY REFERENCES public.bookings(id) ON DELETE CASCADE,
  passenger_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  otp_code text NOT NULL CHECK (otp_code ~ '^[0-9]{4}$'),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_booking_pickup_otps_passenger ON public.booking_pickup_otps (passenger_id);
