-- ============================================================================
-- Migration 0009: Atomic Booking, Ride Lifecycle, OTP & Chat RPC Functions
-- ============================================================================

-- 1. Publish a ride with ordered intermediate stops atomically
CREATE OR REPLACE FUNCTION public.publish_ride_with_stops(
  p_vehicle_id uuid,
  p_origin_name text,
  p_origin_lat double precision,
  p_origin_lng double precision,
  p_destination_name text,
  p_destination_lat double precision,
  p_destination_lng double precision,
  p_pickup_location text,
  p_departure_at timestamptz,
  p_total_seats integer,
  p_price_per_seat numeric,
  p_luggage_policy text DEFAULT 'Small backpack allowed',
  p_instructions text DEFAULT NULL,
  p_helmet_provided boolean DEFAULT false,
  p_estimated_duration_mins integer DEFAULT NULL,
  p_status public.ride_status DEFAULT 'active',
  p_stops jsonb DEFAULT '[]'::jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_ride_id uuid;
  v_stop jsonb;
  v_idx integer := 1;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_status NOT IN ('draft', 'active') THEN
    RAISE EXCEPTION 'New rides can only be created as draft or active';
  END IF;

  IF p_status = 'active' AND p_departure_at <= now() THEN
    RAISE EXCEPTION 'Departure time must be in the future';
  END IF;

  INSERT INTO public.rides (
    provider_id, vehicle_id, origin_name, origin_lat, origin_lng,
    destination_name, destination_lat, destination_lng, pickup_location,
    departure_at, estimated_duration_mins, total_seats, available_seats,
    price_per_seat, luggage_policy, instructions, helmet_provided, status
  )
  VALUES (
    v_user_id, p_vehicle_id, trim(p_origin_name), p_origin_lat, p_origin_lng,
    trim(p_destination_name), p_destination_lat, p_destination_lng, trim(p_pickup_location),
    p_departure_at, p_estimated_duration_mins, p_total_seats, p_total_seats,
    p_price_per_seat, COALESCE(NULLIF(trim(p_luggage_policy), ''), 'Small backpack allowed'),
    NULLIF(trim(p_instructions), ''), COALESCE(p_helmet_provided, false), p_status
  )
  RETURNING id INTO v_ride_id;

  IF p_stops IS NOT NULL AND jsonb_typeof(p_stops) = 'array' THEN
    FOR v_stop IN SELECT * FROM jsonb_array_elements(p_stops)
    LOOP
      INSERT INTO public.ride_stops (
        ride_id,
        stop_order,
        location_name,
        lat,
        lng,
        estimated_arrival_offset_mins,
        price_from_origin
      )
      VALUES (
        v_ride_id,
        COALESCE((v_stop ->> 'stop_order')::integer, v_idx),
        trim(v_stop ->> 'location_name'),
        (v_stop ->> 'lat')::double precision,
        (v_stop ->> 'lng')::double precision,
        NULLIF(v_stop ->> 'estimated_arrival_offset_mins', '')::integer,
        NULLIF(v_stop ->> 'price_from_origin', '')::numeric
      );
      v_idx := v_idx + 1;
    END LOOP;
  END IF;

  RETURN v_ride_id;
END;
$$;

-- 2. Create a booking request atomically (prevents double-booking & over-capacity)
CREATE OR REPLACE FUNCTION public.create_booking_request(
  p_ride_id uuid,
  p_seats_requested integer DEFAULT 1,
  p_pickup_note text DEFAULT NULL,
  p_stop_id uuid DEFAULT NULL
)
RETURNS public.bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_passenger RECORD;
  v_ride RECORD;
  v_stop_price numeric;
  v_unit_price numeric;
  v_booking public.bookings;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_seats_requested IS NULL OR p_seats_requested < 1 THEN
    RAISE EXCEPTION 'At least 1 seat must be requested';
  END IF;

  SELECT id, full_name, is_suspended
    INTO v_passenger
  FROM public.profiles
  WHERE id = v_user_id;

  IF NOT FOUND OR v_passenger.is_suspended THEN
    RAISE EXCEPTION 'Your account is not eligible to book rides';
  END IF;

  -- Lock the ride row to prevent race conditions
  SELECT *
    INTO v_ride
  FROM public.rides
  WHERE id = p_ride_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Ride not found';
  END IF;

  IF v_ride.provider_id = v_user_id THEN
    RAISE EXCEPTION 'You cannot book your own ride';
  END IF;

  IF v_ride.status <> 'active' THEN
    RAISE EXCEPTION 'Ride is not open for booking (current status: %)', v_ride.status;
  END IF;

  IF v_ride.departure_at <= now() THEN
    RAISE EXCEPTION 'Cannot book a ride that has already departed';
  END IF;

  IF v_ride.available_seats < p_seats_requested THEN
    RAISE EXCEPTION 'Not enough available seats (available: %)', v_ride.available_seats;
  END IF;

  -- Check mutual blocks
  IF EXISTS (
    SELECT 1 FROM public.blocked_users
    WHERE (blocker_id = v_ride.provider_id AND blocked_id = v_user_id)
       OR (blocker_id = v_user_id AND blocked_id = v_ride.provider_id)
  ) THEN
    RAISE EXCEPTION 'Booking cannot be created due to user block settings';
  END IF;

  -- Prevent duplicate pending/accepted booking
  IF EXISTS (
    SELECT 1 FROM public.bookings
    WHERE ride_id = p_ride_id
      AND passenger_id = v_user_id
      AND status IN ('pending', 'accepted')
  ) THEN
    RAISE EXCEPTION 'You already have an active or pending booking for this ride';
  END IF;

  v_unit_price := v_ride.price_per_seat;
  IF p_stop_id IS NOT NULL THEN
    SELECT price_from_origin INTO v_stop_price
    FROM public.ride_stops
    WHERE id = p_stop_id AND ride_id = p_ride_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Selected intermediate stop does not belong to this ride';
    END IF;

    IF v_stop_price IS NOT NULL THEN
      v_unit_price := v_stop_price;
    END IF;
  END IF;

  INSERT INTO public.bookings (
    ride_id, passenger_id, stop_id, seats_requested, total_amount, pickup_note, status
  )
  VALUES (
    p_ride_id, v_user_id, p_stop_id, p_seats_requested,
    round(v_unit_price * p_seats_requested, 2),
    NULLIF(trim(p_pickup_note), ''),
    'pending'
  )
  RETURNING * INTO v_booking;

  INSERT INTO public.notifications (user_id, type, title, body, entity_type, entity_id)
  VALUES (
    v_ride.provider_id,
    'booking_request',
    'New booking request from ' || v_passenger.full_name,
    format('%s requested %s seat(s) for %s to %s.', v_passenger.full_name, p_seats_requested, v_ride.origin_name, v_ride.destination_name),
    'booking',
    v_booking.id
  );

  RETURN v_booking;
END;
$$;

-- 3. Provider accepts or rejects a pending booking atomically
CREATE OR REPLACE FUNCTION public.respond_to_booking(
  p_booking_id uuid,
  p_decision public.booking_status,
  p_reason text DEFAULT NULL
)
RETURNS public.bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_booking public.bookings;
  v_ride public.rides;
  v_new_seats integer;
  v_otp text;
  v_otp_hash text;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_decision NOT IN ('accepted', 'rejected') THEN
    RAISE EXCEPTION 'Decision must be accepted or rejected';
  END IF;

  -- Lock booking first, then ride
  SELECT * INTO v_booking
  FROM public.bookings
  WHERE id = p_booking_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking not found';
  END IF;

  SELECT * INTO v_ride
  FROM public.rides
  WHERE id = v_booking.ride_id
  FOR UPDATE;

  IF v_ride.provider_id <> v_user_id THEN
    RAISE EXCEPTION 'Forbidden: only the ride provider can respond to this booking';
  END IF;

  IF v_booking.status <> 'pending' THEN
    RAISE EXCEPTION 'Only pending bookings can be accepted or rejected (current: %)', v_booking.status;
  END IF;

  IF p_decision = 'rejected' THEN
    UPDATE public.bookings
    SET
      status = 'rejected',
      rejected_at = now(),
      cancellation_reason = NULLIF(trim(p_reason), '')
    WHERE id = p_booking_id
    RETURNING * INTO v_booking;

    INSERT INTO public.notifications (user_id, type, title, body, entity_type, entity_id)
    VALUES (
      v_booking.passenger_id,
      'booking_rejected',
      'Booking request declined',
      format('Your request for %s to %s was declined.%s',
        v_ride.origin_name, v_ride.destination_name,
        CASE WHEN NULLIF(trim(p_reason), '') IS NOT NULL THEN ' Reason: ' || trim(p_reason) ELSE '' END),
      'booking',
      v_booking.id
    );

    RETURN v_booking;
  END IF;

  -- Decision = 'accepted'
  IF v_ride.status <> 'active' THEN
    RAISE EXCEPTION 'Ride is not active (current status: %)', v_ride.status;
  END IF;

  IF v_ride.available_seats < v_booking.seats_requested THEN
    RAISE EXCEPTION 'Insufficient seats remaining (available: %, requested: %)', v_ride.available_seats, v_booking.seats_requested;
  END IF;

  v_new_seats := v_ride.available_seats - v_booking.seats_requested;

  UPDATE public.rides
  SET
    available_seats = v_new_seats,
    status = CASE WHEN v_new_seats = 0 THEN 'fully_booked'::public.ride_status ELSE status END
  WHERE id = v_ride.id;

  -- Generate cryptographically random 4-digit OTP and store hash on booking
  v_otp := lpad((1000 + ((get_byte(gen_random_bytes(2), 0) * 256 + get_byte(gen_random_bytes(2), 1)) % 9000))::text, 4, '0');
  v_otp_hash := encode(digest(v_otp || ':' || v_booking.id::text, 'sha256'), 'hex');

  UPDATE public.bookings
  SET
    status = 'accepted',
    accepted_at = now(),
    ride_otp_hash = v_otp_hash
  WHERE id = p_booking_id
  RETURNING * INTO v_booking;

  INSERT INTO public.booking_pickup_otps (booking_id, passenger_id, otp_code)
  VALUES (v_booking.id, v_booking.passenger_id, v_otp)
  ON CONFLICT (booking_id) DO UPDATE SET otp_code = EXCLUDED.otp_code;

  INSERT INTO public.conversations (booking_id, ride_id, provider_id, passenger_id)
  VALUES (v_booking.id, v_ride.id, v_ride.provider_id, v_booking.passenger_id)
  ON CONFLICT (booking_id) DO NOTHING;

  INSERT INTO public.notifications (user_id, type, title, body, entity_type, entity_id)
  VALUES (
    v_booking.passenger_id,
    'booking_accepted',
    'Booking confirmed!',
    format('Your %s seat(s) from %s to %s are confirmed. Share your pickup OTP with the provider at boarding.',
      v_booking.seats_requested, v_ride.origin_name, v_ride.destination_name),
    'booking',
    v_booking.id
  );

  RETURN v_booking;
END;
$$;

-- 4. Cancel a booking (by passenger or provider) and restore seats atomically
CREATE OR REPLACE FUNCTION public.cancel_booking(
  p_booking_id uuid,
  p_reason text
)
RETURNS public.bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_booking public.bookings;
  v_ride public.rides;
  v_other_user uuid;
  v_restored_seats integer;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NULLIF(trim(p_reason), '') IS NULL THEN
    RAISE EXCEPTION 'Cancellation reason is required';
  END IF;

  SELECT * INTO v_booking
  FROM public.bookings
  WHERE id = p_booking_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking not found';
  END IF;

  SELECT * INTO v_ride
  FROM public.rides
  WHERE id = v_booking.ride_id
  FOR UPDATE;

  IF v_user_id <> v_booking.passenger_id AND v_user_id <> v_ride.provider_id AND NOT public.is_admin(v_user_id) THEN
    RAISE EXCEPTION 'Forbidden: unauthorized to cancel this booking';
  END IF;

  IF v_booking.status NOT IN ('pending', 'accepted') THEN
    RAISE EXCEPTION 'Only pending or accepted bookings can be cancelled';
  END IF;

  IF v_booking.status = 'accepted' THEN
    v_restored_seats := LEAST(v_ride.total_seats, v_ride.available_seats + v_booking.seats_requested);
    UPDATE public.rides
    SET
      available_seats = v_restored_seats,
      status = CASE
        WHEN status = 'fully_booked' AND v_restored_seats > 0 AND departure_at > now()
          THEN 'active'::public.ride_status
        ELSE status
      END
    WHERE id = v_ride.id;
  END IF;

  UPDATE public.bookings
  SET
    status = 'cancelled',
    cancelled_by = v_user_id,
    cancellation_reason = trim(p_reason),
    cancelled_at = now()
  WHERE id = p_booking_id
  RETURNING * INTO v_booking;

  UPDATE public.profiles
  SET cancellation_count = cancellation_count + 1
  WHERE id = v_user_id;

  v_other_user := CASE WHEN v_user_id = v_booking.passenger_id THEN v_ride.provider_id ELSE v_booking.passenger_id END;

  INSERT INTO public.notifications (user_id, type, title, body, entity_type, entity_id)
  VALUES (
    v_other_user,
    'booking_cancelled',
    'Booking cancelled',
    format('Booking for %s to %s was cancelled. Reason: %s', v_ride.origin_name, v_ride.destination_name, trim(p_reason)),
    'booking',
    v_booking.id
  );

  RETURN v_booking;
END;
$$;

-- 5. Cancel an entire ride with mandatory reason and notify all affected passengers
CREATE OR REPLACE FUNCTION public.cancel_ride(
  p_ride_id uuid,
  p_reason text
)
RETURNS public.rides
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_ride public.rides;
  v_was_draft boolean;
  v_b RECORD;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NULLIF(trim(p_reason), '') IS NULL THEN
    RAISE EXCEPTION 'Cancellation reason is required';
  END IF;

  SELECT * INTO v_ride
  FROM public.rides
  WHERE id = p_ride_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Ride not found';
  END IF;

  IF v_ride.provider_id <> v_user_id AND NOT public.is_admin(v_user_id) THEN
    RAISE EXCEPTION 'Forbidden: only the ride provider or an admin can cancel this ride';
  END IF;

  IF v_ride.status NOT IN ('draft', 'active', 'fully_booked') THEN
    RAISE EXCEPTION 'Cannot cancel ride with status %', v_ride.status;
  END IF;

  v_was_draft := (v_ride.status = 'draft');

  UPDATE public.rides
  SET
    status = 'cancelled',
    cancellation_reason = trim(p_reason),
    cancelled_at = now()
  WHERE id = p_ride_id
  RETURNING * INTO v_ride;

  IF NOT v_was_draft THEN
    UPDATE public.profiles
    SET cancellation_count = cancellation_count + 1
    WHERE id = v_ride.provider_id;
  END IF;

  FOR v_b IN
    SELECT id, passenger_id
    FROM public.bookings
    WHERE ride_id = p_ride_id AND status IN ('pending', 'accepted')
    FOR UPDATE
  LOOP
    UPDATE public.bookings
    SET
      status = 'cancelled',
      cancelled_by = v_user_id,
      cancellation_reason = 'Ride cancelled by provider: ' || trim(p_reason),
      cancelled_at = now()
    WHERE id = v_b.id;

    INSERT INTO public.notifications (user_id, type, title, body, entity_type, entity_id)
    VALUES (
      v_b.passenger_id,
      'ride_cancelled',
      'Ride cancelled by provider',
      format('Your ride from %s to %s was cancelled. Reason: %s', v_ride.origin_name, v_ride.destination_name, trim(p_reason)),
      'ride',
      v_ride.id
    );
  END LOOP;

  RETURN v_ride;
END;
$$;

-- 6. Provider verifies passenger 4-digit OTP at pickup & starts ride
CREATE OR REPLACE FUNCTION public.verify_ride_otp(
  p_booking_id uuid,
  p_otp_code text
)
RETURNS public.bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_booking public.bookings;
  v_ride public.rides;
  v_candidate_hash text;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_booking
  FROM public.bookings
  WHERE id = p_booking_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking not found';
  END IF;

  SELECT * INTO v_ride
  FROM public.rides
  WHERE id = v_booking.ride_id
  FOR UPDATE;

  IF v_ride.provider_id <> v_user_id THEN
    RAISE EXCEPTION 'Forbidden: only the ride provider can verify pickup OTP';
  END IF;

  IF v_booking.status <> 'accepted' THEN
    RAISE EXCEPTION 'Booking must be accepted before OTP verification';
  END IF;

  IF v_booking.otp_verified_at IS NOT NULL THEN
    RETURN v_booking;
  END IF;

  v_candidate_hash := encode(digest(trim(p_otp_code) || ':' || v_booking.id::text, 'sha256'), 'hex');

  IF v_candidate_hash IS DISTINCT FROM v_booking.ride_otp_hash THEN
    RAISE EXCEPTION 'Invalid pickup OTP code';
  END IF;

  UPDATE public.bookings
  SET otp_verified_at = now()
  WHERE id = p_booking_id
  RETURNING * INTO v_booking;

  IF v_ride.status IN ('active', 'fully_booked') THEN
    UPDATE public.rides
    SET status = 'started', started_at = now()
    WHERE id = v_ride.id;
  END IF;

  RETURN v_booking;
END;
$$;

-- 7. Complete ride & increment completed ride counters
CREATE OR REPLACE FUNCTION public.complete_ride(p_ride_id uuid)
RETURNS public.rides
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_ride public.rides;
  v_b RECORD;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_ride
  FROM public.rides
  WHERE id = p_ride_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Ride not found';
  END IF;

  IF v_ride.provider_id <> v_user_id AND NOT public.is_admin(v_user_id) THEN
    RAISE EXCEPTION 'Forbidden: only the provider or admin can complete this ride';
  END IF;

  IF v_ride.status NOT IN ('active', 'fully_booked', 'started') THEN
    RAISE EXCEPTION 'Ride with status % cannot be completed', v_ride.status;
  END IF;

  UPDATE public.rides
  SET status = 'completed', completed_at = now()
  WHERE id = p_ride_id
  RETURNING * INTO v_ride;

  UPDATE public.profiles
  SET completed_rides_count = completed_rides_count + 1
  WHERE id = v_ride.provider_id;

  FOR v_b IN
    SELECT id, passenger_id
    FROM public.bookings
    WHERE ride_id = p_ride_id AND status = 'accepted'
    FOR UPDATE
  LOOP
    UPDATE public.bookings
    SET status = 'completed', completed_at = now()
    WHERE id = v_b.id;

    UPDATE public.profiles
    SET completed_rides_count = completed_rides_count + 1
    WHERE id = v_b.passenger_id;
  END LOOP;

  -- Reject any leftover unaccepted pending bookings
  UPDATE public.bookings
  SET status = 'rejected', rejected_at = now(), cancellation_reason = 'Ride completed'
  WHERE ride_id = p_ride_id AND status = 'pending';

  RETURN v_ride;
END;
$$;

-- 8. Mark incoming messages in a conversation as read
CREATE OR REPLACE FUNCTION public.mark_messages_read(p_conversation_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_count integer;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.conversations
    WHERE id = p_conversation_id
      AND (provider_id = v_user_id OR passenger_id = v_user_id)
  ) THEN
    RAISE EXCEPTION 'Forbidden: not a conversation participant';
  END IF;

  UPDATE public.messages
  SET read_at = now()
  WHERE conversation_id = p_conversation_id
    AND sender_id <> v_user_id
    AND read_at IS NULL;

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

-- 9. Secure contact sharing ONLY for confirmed/completed booking participants
CREATE OR REPLACE FUNCTION public.get_booking_contact_details(p_booking_id uuid)
RETURNS TABLE (
  provider_id uuid,
  provider_name text,
  provider_phone text,
  passenger_id uuid,
  passenger_name text,
  passenger_phone text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_booking RECORD;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT b.status, b.passenger_id, r.provider_id
    INTO v_booking
  FROM public.bookings b
  JOIN public.rides r ON r.id = b.ride_id
  WHERE b.id = p_booking_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking not found';
  END IF;

  IF v_booking.status NOT IN ('accepted', 'completed') THEN
    RAISE EXCEPTION 'Contact details are only shared after booking confirmation';
  END IF;

  IF v_user_id <> v_booking.passenger_id AND v_user_id <> v_booking.provider_id AND NOT public.is_admin(v_user_id) THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  RETURN QUERY
  SELECT
    prov.id, prov.full_name, prov.phone,
    pass.id, pass.full_name, pass.phone
  FROM public.profiles prov
  JOIN public.profiles pass ON pass.id = v_booking.passenger_id
  WHERE prov.id = v_booking.provider_id;
END;
$$;
