-- ============================================================================
-- SafarSaathi Backend Verification Suite (Runs inside a rolled-back transaction)
-- Execute against local/dev PostgreSQL with `psql -v ON_ERROR_STOP=1 -f ...`
-- ============================================================================

BEGIN;

DO $$
DECLARE
  v_provider uuid := gen_random_uuid();
  v_passenger uuid := gen_random_uuid();
  v_other_user uuid := gen_random_uuid();
  v_car_id uuid;
  v_bike_id uuid;
  v_ride_id uuid;
  v_booking public.bookings;
  v_otp text;
  v_match_count integer;
  v_seats_after integer;
BEGIN
  -- Setup 3 test auth users
  INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data, created_at, updated_at)
  VALUES
    (v_provider, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'test_prov@example.com', 'hash', now(), '{"full_name":"Test Provider"}'::jsonb, now(), now()),
    (v_passenger, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'test_pass@example.com', 'hash', now(), '{"full_name":"Test Passenger"}'::jsonb, now(), now()),
    (v_other_user, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'test_other@example.com', 'hash', now(), '{"full_name":"Other User"}'::jsonb, now(), now());

  -- Verify provider profile (as DB superuser/admin)
  UPDATE public.profiles SET verification_status = 'verified', phone_verified = true WHERE id = v_provider;

  -- Create verified car & bike
  INSERT INTO public.vehicles (owner_id, vehicle_type, registration_number, manufacturer, model, max_passenger_capacity, verification_status)
  VALUES
    (v_provider, 'car', 'MP09TEST01', 'Tata', 'Nexon', 2, 'verified')
  RETURNING id INTO v_car_id;

  INSERT INTO public.vehicles (owner_id, vehicle_type, registration_number, manufacturer, model, max_passenger_capacity, verification_status)
  VALUES
    (v_provider, 'bike', 'MP09TEST02', 'Honda', 'CB350', 1, 'verified')
  RETURNING id INTO v_bike_id;

  -- Test 1: Bike with >1 seat must fail
  BEGIN
    INSERT INTO public.rides (
      provider_id, vehicle_id, origin_name, origin_lat, origin_lng,
      destination_name, destination_lat, destination_lng, pickup_location,
      departure_at, total_seats, available_seats, price_per_seat, status
    ) VALUES (
      v_provider, v_bike_id, 'Indore', 22.7196, 75.8577,
      'Ujjain', 23.1765, 75.7885, 'Vijay Nagar',
      now() + INTERVAL '1 day', 2, 2, 150, 'active'
    );
    RAISE EXCEPTION 'Expected bike >1 seat constraint failure';
  EXCEPTION WHEN OTHERS THEN
    NULL; -- Expected
  END;

  -- Test 2: Publish ride as provider via RPC
  PERFORM set_config('request.jwt.claim.sub', v_provider::text, true);
  PERFORM set_config('role', 'authenticated', true);

  v_ride_id := public.publish_ride_with_stops(
    p_vehicle_id := v_car_id,
    p_origin_name := 'Indore',
    p_origin_lat := 22.7196,
    p_origin_lng := 75.8577,
    p_destination_name := 'Bhopal',
    p_destination_lat := 23.2599,
    p_destination_lng := 77.4126,
    p_pickup_location := 'Radisson Square',
    p_departure_at := now() + INTERVAL '2 days',
    p_total_seats := 2,
    p_price_per_seat := 350,
    p_stops := '[{"location_name":"Dewas","lat":22.9676,"lng":76.0534,"estimated_arrival_offset_mins":45,"price_from_origin":120}]'::jsonb
  );

  -- Test 3: Search matching rides (including intermediate stop Dewas)
  SELECT count(*) INTO v_match_count
  FROM public.search_matching_rides(
    p_origin_lat := 22.72, p_origin_lng := 75.86,
    p_dest_lat := 22.97, p_dest_lng := 76.05,
    p_seats_needed := 2
  );
  ASSERT v_match_count >= 1, 'Expected Indore -> Dewas intermediate stop match';

  -- Test 4: Passenger books 2 seats
  PERFORM set_config('request.jwt.claim.sub', v_passenger::text, true);
  v_booking := public.create_booking_request(v_ride_id, 2, 'Near gate 2', NULL);
  ASSERT v_booking.status = 'pending', 'Booking must start as pending';

  -- Test 5: Duplicate booking must fail
  BEGIN
    PERFORM public.create_booking_request(v_ride_id, 1, NULL, NULL);
    RAISE EXCEPTION 'Expected duplicate booking failure';
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;

  -- Test 6: Provider accepts booking -> ride becomes fully_booked, OTP & conversation created
  PERFORM set_config('request.jwt.claim.sub', v_provider::text, true);
  v_booking := public.respond_to_booking(v_booking.id, 'accepted', NULL);
  ASSERT v_booking.status = 'accepted', 'Booking must be accepted';

  SELECT available_seats INTO v_seats_after FROM public.rides WHERE id = v_ride_id;
  ASSERT v_seats_after = 0, 'Available seats must drop to 0';

  -- Provider MUST NOT be able to read passenger pickup OTP via RLS
  SELECT otp_code INTO v_otp FROM public.booking_pickup_otps WHERE booking_id = v_booking.id;
  ASSERT v_otp IS NULL, 'Provider must not read passenger pickup OTP under RLS';

  -- Passenger CAN read their pickup OTP
  PERFORM set_config('request.jwt.claim.sub', v_passenger::text, true);
  SELECT otp_code INTO v_otp FROM public.booking_pickup_otps WHERE booking_id = v_booking.id;
  ASSERT v_otp IS NOT NULL AND char_length(v_otp) = 4, 'Passenger must see 4-digit OTP';

  -- Test 7: Provider verifies OTP -> ride transitions to started, then complete
  PERFORM set_config('request.jwt.claim.sub', v_provider::text, true);
  PERFORM public.verify_ride_otp(v_booking.id, v_otp);
  PERFORM public.complete_ride(v_ride_id);

  -- Test 8: Other user cannot read private vehicle documents or conversations
  PERFORM set_config('request.jwt.claim.sub', v_other_user::text, true);
  PERFORM set_config('role', 'authenticated', true);
  ASSERT (SELECT count(*) FROM public.conversations WHERE booking_id = v_booking.id) = 0,
    'Non-participant must not see conversation';

  RAISE NOTICE 'ALL SAFARSAATHI BACKEND TESTS PASSED';
END $$;

ROLLBACK;
