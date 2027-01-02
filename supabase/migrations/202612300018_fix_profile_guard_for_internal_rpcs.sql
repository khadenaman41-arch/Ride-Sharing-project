-- Fix: SECURITY DEFINER lifecycle RPCs/triggers failed with
-- "Forbidden: protected profile fields cannot be modified directly"
-- because guard_profile_sensitive_columns() blocked their internal counter updates
-- when invoked by non-admin authenticated users.

CREATE OR REPLACE FUNCTION public.guard_profile_sensitive_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL
     OR current_setting('role', true) = 'service_role'
     OR current_setting('app.allow_profile_internal_update', true) = '1'
     OR public.is_admin(auth.uid()) THEN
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

  IF NEW.phone IS DISTINCT FROM OLD.phone THEN
    NEW.phone_verified = false;
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.cancel_booking(p_booking_id uuid, p_reason text)
RETURNS bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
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

  PERFORM set_config('app.allow_profile_internal_update', '1', true);
  UPDATE public.profiles
  SET cancellation_count = cancellation_count + 1
  WHERE id = v_user_id;
  PERFORM set_config('app.allow_profile_internal_update', '0', true);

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
$function$;

CREATE OR REPLACE FUNCTION public.cancel_ride(p_ride_id uuid, p_reason text)
RETURNS rides
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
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
    PERFORM set_config('app.allow_profile_internal_update', '1', true);
    UPDATE public.profiles
    SET cancellation_count = cancellation_count + 1
    WHERE id = v_ride.provider_id;
    PERFORM set_config('app.allow_profile_internal_update', '0', true);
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
$function$;

CREATE OR REPLACE FUNCTION public.complete_ride(p_ride_id uuid)
RETURNS rides
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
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

  PERFORM set_config('app.allow_profile_internal_update', '1', true);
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
  PERFORM set_config('app.allow_profile_internal_update', '0', true);

  UPDATE public.bookings
  SET status = 'rejected', rejected_at = now(), cancellation_reason = 'Ride completed'
  WHERE ride_id = p_ride_id AND status = 'pending';

  RETURN v_ride;
END;
$function$;

CREATE OR REPLACE FUNCTION public.recompute_profile_rating()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_target_user uuid;
BEGIN
  v_target_user := COALESCE(NEW.reviewee_id, OLD.reviewee_id);

  PERFORM set_config('app.allow_profile_internal_update', '1', true);
  UPDATE public.profiles
  SET
    average_rating = COALESCE((SELECT round(avg(rating)::numeric, 2) FROM public.reviews WHERE reviewee_id = v_target_user), 0.00),
    total_reviews = (SELECT count(*)::integer FROM public.reviews WHERE reviewee_id = v_target_user),
    updated_at = now()
  WHERE id = v_target_user;
  PERFORM set_config('app.allow_profile_internal_update', '0', true);

  RETURN NULL;
END;
$function$;
