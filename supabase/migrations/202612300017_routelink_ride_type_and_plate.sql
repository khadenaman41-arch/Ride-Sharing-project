-- 1. Add ride_type column ('regular' | 'women_friendly') to public.rides
ALTER TABLE public.rides
  ADD COLUMN IF NOT EXISTS ride_type text NOT NULL DEFAULT 'regular';

DO $$ BEGIN
  ALTER TABLE public.rides
    ADD CONSTRAINT chk_rides_ride_type
    CHECK (ride_type IN ('regular', 'women_friendly'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 2. Append full registration_number to public_vehicles view (PostgreSQL requires new columns at end)
CREATE OR REPLACE VIEW public.public_vehicles AS
SELECT
  id,
  owner_id,
  vehicle_type,
  manufacturer,
  model,
  color,
  year,
  max_passenger_capacity,
  photo_url,
  verification_status,
  created_at,
  registration_number
FROM public.vehicles
WHERE is_active = true;

-- 3. Replace publish_ride_with_stops cleanly with single 19-arg signature (adds p_ride_type)
DROP FUNCTION IF EXISTS public.publish_ride_with_stops(
  uuid, text, double precision, double precision,
  text, double precision, double precision, text,
  timestamptz, integer, numeric, text, text, boolean,
  integer, public.ride_status, jsonb, text
);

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
  p_stops jsonb DEFAULT '[]'::jsonb,
  p_payment_mode text DEFAULT 'expense_share',
  p_ride_type text DEFAULT 'regular'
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
  v_mode text := COALESCE(NULLIF(trim(p_payment_mode), ''), 'expense_share');
  v_ride_type text := COALESCE(NULLIF(trim(p_ride_type), ''), 'regular');
  v_price numeric := CASE WHEN v_mode = 'no_payment' THEN 0 ELSE p_price_per_seat END;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF v_mode NOT IN ('expense_share', 'no_payment') THEN
    RAISE EXCEPTION 'Invalid payment mode';
  END IF;

  IF v_ride_type NOT IN ('regular', 'women_friendly') THEN
    RAISE EXCEPTION 'Invalid ride type';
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
    price_per_seat, payment_mode, ride_type, luggage_policy, instructions, helmet_provided, status
  )
  VALUES (
    v_user_id, p_vehicle_id, trim(p_origin_name), p_origin_lat, p_origin_lng,
    trim(p_destination_name), p_destination_lat, p_destination_lng, trim(p_pickup_location),
    p_departure_at, p_estimated_duration_mins, p_total_seats, p_total_seats,
    v_price, v_mode, v_ride_type, COALESCE(NULLIF(trim(p_luggage_policy), ''), 'Small backpack allowed'),
    NULLIF(trim(p_instructions), ''), COALESCE(p_helmet_provided, false), p_status
  )
  RETURNING id INTO v_ride_id;

  IF p_stops IS NOT NULL AND jsonb_typeof(p_stops) = 'array' THEN
    FOR v_stop IN SELECT * FROM jsonb_array_elements(p_stops)
    LOOP
      INSERT INTO public.ride_stops (
        ride_id, stop_order, location_name, lat, lng, estimated_arrival_offset_mins, price_from_origin
      )
      VALUES (
        v_ride_id,
        COALESCE((v_stop ->> 'stop_order')::integer, v_idx),
        trim(v_stop ->> 'location_name'),
        (v_stop ->> 'lat')::double precision,
        (v_stop ->> 'lng')::double precision,
        NULLIF(v_stop ->> 'estimated_arrival_offset_mins', '')::integer,
        CASE WHEN v_mode = 'no_payment' THEN 0 ELSE NULLIF(v_stop ->> 'price_from_origin', '')::numeric END
      );
      v_idx := v_idx + 1;
    END LOOP;
  END IF;

  RETURN v_ride_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.publish_ride_with_stops(
  uuid, text, double precision, double precision,
  text, double precision, double precision, text,
  timestamptz, integer, numeric, text, text, boolean,
  integer, public.ride_status, jsonb, text, text
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.publish_ride_with_stops(
  uuid, text, double precision, double precision,
  text, double precision, double precision, text,
  timestamptz, integer, numeric, text, text, boolean,
  integer, public.ride_status, jsonb, text, text
) TO authenticated;

-- 4. Replace search_matching_rides cleanly with p_ride_type filter + full plate + ride_type output
DROP FUNCTION IF EXISTS public.search_matching_rides(
  double precision, double precision, double precision, double precision,
  text, text, date, integer, public.vehicle_type, numeric, double precision, integer, integer
);

CREATE OR REPLACE FUNCTION public.search_matching_rides(
  p_origin_lat double precision DEFAULT NULL,
  p_origin_lng double precision DEFAULT NULL,
  p_dest_lat double precision DEFAULT NULL,
  p_dest_lng double precision DEFAULT NULL,
  p_origin_query text DEFAULT NULL,
  p_dest_query text DEFAULT NULL,
  p_travel_date date DEFAULT NULL,
  p_seats_needed integer DEFAULT 1,
  p_vehicle_type public.vehicle_type DEFAULT NULL,
  p_max_price numeric DEFAULT NULL,
  p_max_detour_km double precision DEFAULT 30.0,
  p_limit integer DEFAULT 20,
  p_offset integer DEFAULT 0,
  p_ride_type text DEFAULT NULL
)
RETURNS TABLE (
  ride_id uuid,
  provider_id uuid,
  provider_name text,
  provider_avatar text,
  provider_verified boolean,
  provider_rating numeric,
  provider_completed_rides integer,
  vehicle_id uuid,
  vehicle_type public.vehicle_type,
  vehicle_registration_number text,
  vehicle_manufacturer text,
  vehicle_model text,
  vehicle_verified boolean,
  origin_name text,
  destination_name text,
  pickup_location text,
  departure_at timestamptz,
  available_seats integer,
  total_seats integer,
  price_per_seat numeric,
  payment_mode text,
  ride_type text,
  luggage_policy text,
  helmet_provided boolean,
  origin_distance_km double precision,
  dest_distance_km double precision,
  match_score double precision,
  total_count bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH candidate_rides AS (
    SELECT
      r.id AS ride_id,
      r.provider_id,
      p.full_name AS provider_name,
      p.avatar_url AS provider_avatar,
      (p.verification_status = 'verified') AS provider_verified,
      p.average_rating AS provider_rating,
      p.completed_rides_count AS provider_completed_rides,
      v.id AS vehicle_id,
      v.vehicle_type,
      v.registration_number AS vehicle_registration_number,
      v.manufacturer AS vehicle_manufacturer,
      v.model AS vehicle_model,
      (v.verification_status = 'verified') AS vehicle_verified,
      r.origin_name,
      r.destination_name,
      r.pickup_location,
      r.departure_at,
      r.available_seats,
      r.total_seats,
      r.price_per_seat,
      r.payment_mode,
      r.ride_type,
      r.luggage_policy,
      r.helmet_provided,
      COALESCE(
        (
          SELECT best.origin_d
          FROM (
            WITH waypoints AS (
              SELECT 0 AS seq, r.origin_lat AS lat, r.origin_lng AS lng
              UNION ALL
              SELECT rs.stop_order AS seq, rs.lat, rs.lng FROM public.ride_stops rs WHERE rs.ride_id = r.id
              UNION ALL
              SELECT 9999 AS seq, r.destination_lat AS lat, r.destination_lng AS lng
            )
            SELECT
              CASE WHEN p_origin_lat IS NOT NULL AND p_origin_lng IS NOT NULL
                THEN public.haversine_km(p_origin_lat, p_origin_lng, o.lat, o.lng)
                ELSE 0.0
              END AS origin_d,
              CASE WHEN p_dest_lat IS NOT NULL AND p_dest_lng IS NOT NULL
                THEN public.haversine_km(p_dest_lat, p_dest_lng, d.lat, d.lng)
                ELSE 0.0
              END AS dest_d
            FROM waypoints o
            JOIN waypoints d ON d.seq > o.seq
          ) best
          ORDER BY (best.origin_d + best.dest_d) ASC
          LIMIT 1
        ),
        999999.0
      ) AS origin_dist,
      COALESCE(
        (
          SELECT best.dest_d
          FROM (
            WITH waypoints AS (
              SELECT 0 AS seq, r.origin_lat AS lat, r.origin_lng AS lng
              UNION ALL
              SELECT rs.stop_order AS seq, rs.lat, rs.lng FROM public.ride_stops rs WHERE rs.ride_id = r.id
              UNION ALL
              SELECT 9999 AS seq, r.destination_lat AS lat, r.destination_lng AS lng
            )
            SELECT
              CASE WHEN p_origin_lat IS NOT NULL AND p_origin_lng IS NOT NULL
                THEN public.haversine_km(p_origin_lat, p_origin_lng, o.lat, o.lng)
                ELSE 0.0
              END AS origin_d,
              CASE WHEN p_dest_lat IS NOT NULL AND p_dest_lng IS NOT NULL
                THEN public.haversine_km(p_dest_lat, p_dest_lng, d.lat, d.lng)
                ELSE 0.0
              END AS dest_d
            FROM waypoints o
            JOIN waypoints d ON d.seq > o.seq
          ) best
          ORDER BY (best.origin_d + best.dest_d) ASC
          LIMIT 1
        ),
        999999.0
      ) AS dest_dist
    FROM public.rides r
    JOIN public.profiles p ON p.id = r.provider_id
    JOIN public.vehicles v ON v.id = r.vehicle_id
    WHERE r.status = 'active'
      AND r.departure_at > now()
      AND r.available_seats >= GREATEST(1, COALESCE(p_seats_needed, 1))
      AND p.is_suspended = false
      AND v.is_active = true
      AND (p_vehicle_type IS NULL OR v.vehicle_type = p_vehicle_type)
      AND (p_ride_type IS NULL OR r.ride_type = p_ride_type)
      AND (p_max_price IS NULL OR r.price_per_seat <= p_max_price)
      AND (p_travel_date IS NULL OR (r.departure_at AT TIME ZONE 'Asia/Kolkata')::date = p_travel_date)
      AND (
        auth.uid() IS NULL
        OR NOT EXISTS (
          SELECT 1 FROM public.blocked_users bu
          WHERE (bu.blocker_id = auth.uid() AND bu.blocked_id = r.provider_id)
             OR (bu.blocker_id = r.provider_id AND bu.blocked_id = auth.uid())
        )
      )
      AND (
        (p_origin_lat IS NOT NULL AND p_origin_lng IS NOT NULL)
        OR NULLIF(trim(p_origin_query), '') IS NULL
        OR r.origin_name ILIKE '%' || trim(p_origin_query) || '%'
        OR r.pickup_location ILIKE '%' || trim(p_origin_query) || '%'
        OR EXISTS (
          SELECT 1 FROM public.ride_stops rs
          WHERE rs.ride_id = r.id AND rs.location_name ILIKE '%' || trim(p_origin_query) || '%'
        )
      )
      AND (
        (p_dest_lat IS NOT NULL AND p_dest_lng IS NOT NULL)
        OR NULLIF(trim(p_dest_query), '') IS NULL
        OR r.destination_name ILIKE '%' || trim(p_dest_query) || '%'
        OR EXISTS (
          SELECT 1 FROM public.ride_stops rs
          WHERE rs.ride_id = r.id AND rs.location_name ILIKE '%' || trim(p_dest_query) || '%'
        )
      )
  ),
  filtered AS (
    SELECT
      *,
      ROUND((
        GREATEST(0.0, 40.0 - LEAST(40.0, origin_dist * (40.0 / GREATEST(1.0, p_max_detour_km)))) +
        GREATEST(0.0, 40.0 - LEAST(40.0, dest_dist * (40.0 / GREATEST(1.0, p_max_detour_km)))) +
        (CASE WHEN provider_verified AND vehicle_verified THEN 10.0 ELSE 0.0 END) +
        (LEAST(5.0, COALESCE(provider_rating, 0.0)) * 2.0)
      )::numeric, 2)::double precision AS computed_score
    FROM candidate_rides
    WHERE (p_origin_lat IS NULL OR p_origin_lng IS NULL OR origin_dist <= p_max_detour_km)
      AND (p_dest_lat IS NULL OR p_dest_lng IS NULL OR dest_dist <= p_max_detour_km)
  )
  SELECT
    f.ride_id,
    f.provider_id,
    f.provider_name,
    f.provider_avatar,
    f.provider_verified,
    f.provider_rating,
    f.provider_completed_rides,
    f.vehicle_id,
    f.vehicle_type,
    f.vehicle_registration_number,
    f.vehicle_manufacturer,
    f.vehicle_model,
    f.vehicle_verified,
    f.origin_name,
    f.destination_name,
    f.pickup_location,
    f.departure_at,
    f.available_seats,
    f.total_seats,
    f.price_per_seat,
    f.payment_mode,
    f.ride_type,
    f.luggage_policy,
    f.helmet_provided,
    ROUND(f.origin_dist::numeric, 2)::double precision AS origin_distance_km,
    ROUND(f.dest_dist::numeric, 2)::double precision AS dest_distance_km,
    f.computed_score AS match_score,
    COUNT(*) OVER() AS total_count
  FROM filtered f
  ORDER BY f.computed_score DESC, f.departure_at ASC
  LIMIT LEAST(100, GREATEST(1, COALESCE(p_limit, 20)))
  OFFSET GREATEST(0, COALESCE(p_offset, 0));
$$;

GRANT EXECUTE ON FUNCTION public.search_matching_rides(
  double precision, double precision, double precision, double precision,
  text, text, date, integer, public.vehicle_type, numeric, double precision, integer, integer, text
) TO anon, authenticated;
