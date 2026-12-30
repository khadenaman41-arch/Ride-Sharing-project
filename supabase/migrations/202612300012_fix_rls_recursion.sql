-- ============================================================================
-- Migration 0012: Fix Circular RLS Recursion Between rides and bookings
-- ============================================================================

-- SECURITY DEFINER helpers break circular RLS evaluation between rides & bookings
CREATE OR REPLACE FUNCTION public.is_ride_passenger(
  p_ride_id uuid,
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
    FROM public.bookings b
    WHERE b.ride_id = p_ride_id
      AND b.passenger_id = p_user_id
  );
$$;

CREATE OR REPLACE FUNCTION public.is_ride_provider(
  p_ride_id uuid,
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
    FROM public.rides r
    WHERE r.id = p_ride_id
      AND r.provider_id = p_user_id
  );
$$;

-- Replace rides SELECT policy using is_ride_passenger()
DROP POLICY IF EXISTS "rides_select_public_or_participant" ON public.rides;
CREATE POLICY "rides_select_public_or_participant"
  ON public.rides FOR SELECT
  USING (
    status IN ('active', 'fully_booked')
    OR provider_id = auth.uid()
    OR public.is_admin()
    OR public.is_ride_passenger(id)
  );

-- Replace ride_stops SELECT policy using is_ride_passenger()
DROP POLICY IF EXISTS "ride_stops_select_visible_rides" ON public.ride_stops;
CREATE POLICY "ride_stops_select_visible_rides"
  ON public.ride_stops FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.rides r
      WHERE r.id = ride_stops.ride_id
        AND (
          r.status IN ('active', 'fully_booked')
          OR r.provider_id = auth.uid()
          OR public.is_admin()
          OR public.is_ride_passenger(r.id)
        )
    )
  );

-- Replace bookings SELECT policy using is_ride_provider()
DROP POLICY IF EXISTS "bookings_select_participants_or_admin" ON public.bookings;
CREATE POLICY "bookings_select_participants_or_admin"
  ON public.bookings FOR SELECT
  USING (
    passenger_id = auth.uid()
    OR public.is_admin()
    OR public.is_ride_provider(ride_id)
  );
