-- ============================================================================
-- SafarSaathi Development Seed Data (DO NOT RUN IN PRODUCTION)
-- Example intercity corridors: Indore-Bhopal, Indore-Ujjain, Bhopal-Betul, Indore-Dewas
-- ============================================================================

DO $$
DECLARE
  v_provider_car uuid := '11111111-1111-4111-8111-111111111101';
  v_provider_bike uuid := '11111111-1111-4111-8111-111111111102';
  v_seeker_id uuid := '11111111-1111-4111-8111-111111111103';
  v_car_id uuid := '22222222-2222-4222-8222-222222222201';
  v_bike_id uuid := '22222222-2222-4222-8222-222222222202';
  v_ride_ind_bpl uuid := '33333333-3333-4333-8333-333333333301';
  v_ride_ind_ujn uuid := '33333333-3333-4333-8333-333333333302';
  v_ride_bpl_btl uuid := '33333333-3333-4333-8333-333333333303';
BEGIN
  -- 1. Create sample auth users (password: DevPass@123! for local testing only)
  INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data, created_at, updated_at)
  VALUES
    (v_provider_car, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'aarav.sharma@example.com', extensions.crypt('DevPass@123!', extensions.gen_salt('bf')), now(), '{"full_name":"Aarav Sharma","city":"Indore"}'::jsonb, now(), now()),
    (v_provider_bike, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rohan.verma@example.com', extensions.crypt('DevPass@123!', extensions.gen_salt('bf')), now(), '{"full_name":"Rohan Verma","city":"Indore"}'::jsonb, now(), now()),
    (v_seeker_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'priya.patel@example.com', extensions.crypt('DevPass@123!', extensions.gen_salt('bf')), now(), '{"full_name":"Priya Patel","city":"Bhopal"}'::jsonb, now(), now())
  ON CONFLICT (id) DO NOTHING;

  -- 2. Mark sample users as verified
  UPDATE public.profiles
  SET
    phone = CASE id
      WHEN v_provider_car THEN '+919826011101'
      WHEN v_provider_bike THEN '+919826011102'
      ELSE '+919826011103'
    END,
    phone_verified = true,
    email_verified = true,
    verification_status = 'verified',
    average_rating = CASE id
      WHEN v_provider_car THEN 4.85
      WHEN v_provider_bike THEN 4.70
      ELSE 4.90
    END,
    completed_rides_count = CASE id
      WHEN v_provider_car THEN 14
      WHEN v_provider_bike THEN 8
      ELSE 5
    END
  WHERE id IN (v_provider_car, v_provider_bike, v_seeker_id);

  -- 3. Sample verified vehicles (Car & Bike)
  INSERT INTO public.vehicles (id, owner_id, vehicle_type, registration_number, manufacturer, model, color, year, max_passenger_capacity, verification_status)
  VALUES
    (v_car_id, v_provider_car, 'car', 'MP09AB4521', 'Maruti Suzuki', 'Baleno', 'Midnight Blue', 2023, 3, 'verified'),
    (v_bike_id, v_provider_bike, 'bike', 'MP09XY8812', 'Royal Enfield', 'Classic 350', 'Matte Black', 2022, 1, 'verified')
  ON CONFLICT (id) DO NOTHING;

  -- 4. Sample active intercity rides
  INSERT INTO public.rides (
    id, provider_id, vehicle_id, origin_name, origin_lat, origin_lng,
    destination_name, destination_lat, destination_lng, pickup_location,
    departure_at, estimated_duration_mins, total_seats, available_seats,
    price_per_seat, luggage_policy, instructions, helmet_provided, status
  )
  VALUES
    (
      v_ride_ind_bpl, v_provider_car, v_car_id,
      'Indore', 22.7196, 75.8577,
      'Bhopal', 23.2599, 77.4126,
      'Vijay Nagar Square, Indore',
      now() + INTERVAL '2 days', 210, 3, 3,
      380.00, '1 cabin bag + 1 backpack', 'AC car, punctual departure from Vijay Nagar.', false, 'active'
    ),
    (
      v_ride_ind_ujn, v_provider_bike, v_bike_id,
      'Indore', 22.7196, 75.8577,
      'Ujjain', 23.1765, 75.7885,
      'Aurobindo Hospital Gate, Indore',
      now() + INTERVAL '1 day', 75, 1, 1,
      140.00, 'Small backpack only', 'Extra ISI helmet provided for pillion rider.', true, 'active'
    ),
    (
      v_ride_bpl_btl, v_provider_car, v_car_id,
      'Bhopal', 23.2599, 77.4126,
      'Betul', 21.9008, 77.9006,
      'Habibganj / Rani Kamalapati Station, Bhopal',
      now() + INTERVAL '3 days', 220, 3, 3,
      420.00, '1 medium suitcase allowed', 'Direct highway drive via Obedullaganj and Itarsi.', false, 'active'
    )
  ON CONFLICT (id) DO NOTHING;

  -- 5. Intermediate stops (e.g., Indore -> Dewas -> Sehore -> Bhopal)
  INSERT INTO public.ride_stops (ride_id, stop_order, location_name, lat, lng, estimated_arrival_offset_mins, price_from_origin)
  VALUES
    (v_ride_ind_bpl, 1, 'Dewas', 22.9676, 76.0534, 45, 120.00),
    (v_ride_ind_bpl, 2, 'Sehore', 23.2032, 77.0844, 155, 310.00),
    (v_ride_bpl_btl, 1, 'Itarsi', 22.6143, 77.7625, 120, 260.00)
  ON CONFLICT (ride_id, stop_order) DO NOTHING;
END $$;
