-- ============================================================================
-- SafarSaathi Development Seed Data (DO NOT RUN IN PRODUCTION)
-- Indore-focused intra-city hubs & nearby Indore/MP corridors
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
  v_ride_vn_sc uuid := '33333333-3333-4333-8333-333333333304';
  v_ride_bwk_vn uuid := '33333333-3333-4333-8333-333333333305';
  v_ride_pal_rau uuid := '33333333-3333-4333-8333-333333333306';
  v_ride_ind_ptm uuid := '33333333-3333-4333-8333-333333333307';
  v_ride_vn_rssb uuid := '33333333-3333-4333-8333-333333333308';
  v_ride_rw_rssb uuid := '33333333-3333-4333-8333-333333333309';
  v_ride_sc_rssb uuid := '33333333-3333-4333-8333-333333333310';
  v_ride_rau_rssb uuid := '33333333-3333-4333-8333-333333333311';
BEGIN
  -- 1. Create sample auth users (password: DevPass@123! for local testing only)
  INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data, created_at, updated_at)
  VALUES
    (v_provider_car, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'aarav.sharma@example.com', extensions.crypt('DevPass@123!', extensions.gen_salt('bf')), now(), '{"full_name":"Aarav Sharma","city":"Indore"}'::jsonb, now(), now()),
    (v_provider_bike, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rohan.verma@example.com', extensions.crypt('DevPass@123!', extensions.gen_salt('bf')), now(), '{"full_name":"Rohan Verma","city":"Indore"}'::jsonb, now(), now()),
    (v_seeker_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'priya.patel@example.com', extensions.crypt('DevPass@123!', extensions.gen_salt('bf')), now(), '{"full_name":"Priya Patel","city":"Indore"}'::jsonb, now(), now())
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

  -- 4. Sample Indore-first & nearby corridor active rides
  INSERT INTO public.rides (
    id, provider_id, vehicle_id, origin_name, origin_lat, origin_lng,
    destination_name, destination_lat, destination_lng, pickup_location,
    departure_at, estimated_duration_mins, total_seats, available_seats,
    price_per_seat, luggage_policy, instructions, helmet_provided, status
  )
  VALUES
    (
      v_ride_vn_sc, v_provider_bike, v_bike_id,
      'Vijay Nagar, Indore', 22.7533, 75.8937,
      'Super Corridor, Indore', 22.7712, 75.8095,
      'C21 Mall Gate, Vijay Nagar, Indore',
      now() + INTERVAL '6 hours', 28, 1, 1,
      50.00, 'Laptop backpack only', 'Daily office commute to TCS/Infosys campus. Extra helmet provided.', true, 'active'
    ),
    (
      v_ride_bwk_vn, v_provider_car, v_car_id,
      'Bhawarkua, Indore', 22.6926, 75.8676,
      'Vijay Nagar, Indore', 22.7533, 75.8937,
      'Apple Hospital / Bhawarkua Square, Indore',
      now() + INTERVAL '10 hours', 25, 3, 3,
      60.00, 'Backpack or small handbag', 'Morning commute via Geeta Bhawan and Palasia.', false, 'active'
    ),
    (
      v_ride_pal_rau, v_provider_car, v_car_id,
      'Palasia, Indore', 22.7244, 75.8839,
      'Rau / IIM Indore', 22.6345, 75.8040,
      '56 Dukan / Palasia Square, Indore',
      now() + INTERVAL '14 hours', 35, 3, 3,
      70.00, 'Small backpack allowed', 'Smooth AB Road drive via Rajendra Nagar.', false, 'active'
    ),
    (
      v_ride_ind_ptm, v_provider_bike, v_bike_id,
      'Indore Junction', 22.7177, 75.8682,
      'Pithampur', 22.6079, 75.6911,
      'Platform 1 Exit, Indore Junction',
      now() + INTERVAL '18 hours', 50, 1, 1,
      90.00, 'Small backpack only', 'Direct to Pithampur Sector 3 via Rau Circle.', true, 'active'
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
      v_ride_ind_bpl, v_provider_car, v_car_id,
      'Indore', 22.7196, 75.8577,
      'Bhopal', 23.2599, 77.4126,
      'Vijay Nagar Square, Indore',
      now() + INTERVAL '2 days', 210, 3, 3,
      380.00, '1 cabin bag + 1 backpack', 'AC car, punctual departure from Vijay Nagar.', false, 'active'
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

  INSERT INTO public.rides (
    id, provider_id, vehicle_id, origin_name, origin_lat, origin_lng,
    destination_name, destination_lat, destination_lng, pickup_location,
    departure_at, estimated_duration_mins, total_seats, available_seats,
    price_per_seat, payment_mode, luggage_policy, instructions, helmet_provided, status
  )
  VALUES
    (
      v_ride_vn_rssb, v_provider_car, v_car_id,
      'Vijay Nagar, Indore', 22.7533, 75.8937,
      'Radha Soami Satsang Ghar, Khandwa Naka, Indore', 22.6775, 75.8863,
      'C21 Mall Gate, Vijay Nagar, Indore',
      now() + INTERVAL '8 hours', 30, 3, 3,
      0.00, 'no_payment', 'Small bag only', 'Free Seva Ride to Radha Soami Satsang Ghar via Palasia and Bhawarkua. No payment required.', false, 'active'
    ),
    (
      v_ride_rw_rssb, v_provider_bike, v_bike_id,
      'Rajwada, Indore', 22.7186, 75.8554,
      'Radha Soami Satsang Ghar, Khandwa Naka, Indore', 22.6775, 75.8863,
      'Rajwada Palace Main Gate, Indore',
      now() + INTERVAL '9 hours', 22, 1, 1,
      0.00, 'no_payment', 'Small bag only', 'No Payment bike ride to Khandwa Naka Satsang Ghar. Extra helmet available.', true, 'active'
    ),
    (
      v_ride_sc_rssb, v_provider_car, v_car_id,
      'Super Corridor, Indore', 22.7712, 75.8095,
      'Radha Soami Satsang Ghar, Khandwa Naka, Indore', 22.6775, 75.8863,
      'TCS Gate, Super Corridor, Indore',
      now() + INTERVAL '11 hours', 40, 3, 3,
      50.00, 'expense_share', 'Small backpack allowed', 'Via Airport, Annapurna Road, and Rajendra Nagar to Khandwa Naka Satsang Ghar.', false, 'active'
    ),
    (
      v_ride_rau_rssb, v_provider_bike, v_bike_id,
      'Rau / IIM Indore', 22.6345, 75.8040,
      'Radha Soami Satsang Ghar, Khandwa Naka, Indore', 22.6775, 75.8863,
      'Rau Circle, Indore',
      now() + INTERVAL '12 hours', 25, 1, 1,
      0.00, 'no_payment', 'Small bag only', 'Free ride via Tejaji Nagar Bypass to Khandwa Naka Satsang Ghar.', true, 'active'
    )
  ON CONFLICT (id) DO NOTHING;

  -- 5. Intermediate stops inside Indore & highway corridors
  INSERT INTO public.ride_stops (ride_id, stop_order, location_name, lat, lng, estimated_arrival_offset_mins, price_from_origin)
  VALUES
    (v_ride_vn_sc, 1, 'MR-10 / Radisson, Indore', 22.7510, 75.9012, 8, 25.00),
    (v_ride_bwk_vn, 1, 'Geeta Bhawan, Indore', 22.7171, 75.8819, 10, 30.00),
    (v_ride_bwk_vn, 2, 'Palasia, Indore', 22.7244, 75.8839, 15, 40.00),
    (v_ride_pal_rau, 1, 'Rajwada, Indore', 22.7186, 75.8554, 10, 35.00),
    (v_ride_pal_rau, 2, 'Rajendra Nagar, Indore', 22.6776, 75.8364, 22, 50.00),
    (v_ride_ind_ptm, 1, 'Rau / IIM Indore', 22.6345, 75.8040, 25, 50.00),
    (v_ride_vn_rssb, 1, 'Palasia, Indore', 22.7244, 75.8839, 10, 0.00),
    (v_ride_vn_rssb, 2, 'Bhawarkua, Indore', 22.6926, 75.8676, 20, 0.00),
    (v_ride_rw_rssb, 1, 'Navlakha, Indore', 22.7010, 75.8768, 12, 0.00),
    (v_ride_sc_rssb, 1, 'Indore Airport', 22.7218, 75.8011, 12, 20.00),
    (v_ride_sc_rssb, 2, 'Annapurna Road, Indore', 22.6948, 75.8390, 22, 35.00),
    (v_ride_sc_rssb, 3, 'Rajendra Nagar, Indore', 22.6776, 75.8364, 30, 40.00),
    (v_ride_rau_rssb, 1, 'Tejaji Nagar, Indore', 22.6584, 75.8898, 15, 0.00),
    (v_ride_ind_bpl, 1, 'Dewas', 22.9676, 76.0534, 45, 120.00),
    (v_ride_ind_bpl, 2, 'Sehore', 23.2032, 77.0844, 155, 310.00),
    (v_ride_bpl_btl, 1, 'Itarsi', 22.6143, 77.7625, 120, 260.00)
  ON CONFLICT (ride_id, stop_order) DO NOTHING;
END $$;
