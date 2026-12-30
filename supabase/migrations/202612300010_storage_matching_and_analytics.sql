-- ============================================================================
-- Migration 0010: Storage Buckets, Rule-Based Ride Matching & Admin Analytics
-- ============================================================================

-- 1. Storage Buckets
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('avatars', 'avatars', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('vehicle-photos', 'vehicle-photos', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('vehicle-documents', 'vehicle-documents', false, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Storage RLS policies
CREATE POLICY "avatars_public_read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'avatars');

CREATE POLICY "avatars_user_write"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "avatars_user_update"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "avatars_user_delete"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "vehicle_photos_public_read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'vehicle-photos');

CREATE POLICY "vehicle_photos_user_write"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'vehicle-photos' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "vehicle_photos_user_update"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'vehicle-photos' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "vehicle_photos_user_delete"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'vehicle-photos' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Private vehicle-documents: owner + verified admin only
CREATE POLICY "vehicle_docs_bucket_select"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'vehicle-documents'
    AND (auth.uid()::text = (storage.foldername(name))[1] OR public.is_admin())
  );

CREATE POLICY "vehicle_docs_bucket_insert"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'vehicle-documents'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "vehicle_docs_bucket_update"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'vehicle-documents'
    AND (auth.uid()::text = (storage.foldername(name))[1] OR public.is_admin())
  );

CREATE POLICY "vehicle_docs_bucket_delete"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'vehicle-documents'
    AND (auth.uid()::text = (storage.foldername(name))[1] OR public.is_admin())
  );

-- 2. Rule-Based Deterministic Ride Matching Engine
-- Evaluates origin proximity, destination proximity, intermediate stop route overlap,
-- departure date/time compatibility, available seats, vehicle type, and max budget.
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
  p_offset integer DEFAULT 0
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
      r.luggage_policy,
      r.helmet_provided,
      -- Best ordered origin/destination match (origin point order < destination point order)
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
      AND (p_max_price IS NULL OR r.price_per_seat <= p_max_price)
      AND (p_travel_date IS NULL OR (r.departure_at AT TIME ZONE 'Asia/Kolkata')::date = p_travel_date)
      -- Exclude blocked pairs for authenticated caller
      AND (
        auth.uid() IS NULL
        OR NOT EXISTS (
          SELECT 1 FROM public.blocked_users bu
          WHERE (bu.blocker_id = auth.uid() AND bu.blocked_id = r.provider_id)
             OR (bu.blocker_id = r.provider_id AND bu.blocked_id = auth.uid())
        )
      )
      -- Text matching fallback when coordinates are omitted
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

-- 3. Admin Dashboard Analytics RPC
CREATE OR REPLACE FUNCTION public.get_admin_dashboard_stats()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result jsonb;
BEGIN
  IF NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Forbidden: admin access required';
  END IF;

  SELECT jsonb_build_object(
    'total_users', (SELECT count(*) FROM public.profiles),
    'active_providers', (SELECT count(DISTINCT owner_id) FROM public.vehicles WHERE verification_status = 'verified' AND is_active = true),
    'total_rides', (SELECT count(*) FROM public.rides),
    'active_rides', (SELECT count(*) FROM public.rides WHERE status IN ('active', 'fully_booked', 'started')),
    'completed_rides', (SELECT count(*) FROM public.rides WHERE status = 'completed'),
    'cancelled_rides', (SELECT count(*) FROM public.rides WHERE status = 'cancelled'),
    'pending_profile_verifications', (SELECT count(*) FROM public.profiles WHERE verification_status = 'pending'),
    'pending_vehicle_verifications', (SELECT count(*) FROM public.vehicles WHERE verification_status = 'pending'),
    'pending_verifications', (
      (SELECT count(*) FROM public.profiles WHERE verification_status = 'pending') +
      (SELECT count(*) FROM public.vehicles WHERE verification_status = 'pending')
    ),
    'total_bookings', (SELECT count(*) FROM public.bookings),
    'open_reports', (SELECT count(*) FROM public.reports WHERE status IN ('open', 'under_review')),
    'active_sos_alerts', (SELECT count(*) FROM public.sos_alerts WHERE status = 'active'),
    'daily_trends', COALESCE((
      SELECT jsonb_agg(day_row ORDER BY day_row->>'date')
      FROM (
        SELECT jsonb_build_object(
          'date', d::date::text,
          'rides', (SELECT count(*) FROM public.rides r WHERE r.created_at::date = d::date),
          'bookings', (SELECT count(*) FROM public.bookings b WHERE b.created_at::date = d::date)
        ) AS day_row
        FROM generate_series(CURRENT_DATE - INTERVAL '13 days', CURRENT_DATE, INTERVAL '1 day') AS d
      ) t
    ), '[]'::jsonb)
  ) INTO v_result;

  RETURN v_result;
END;
$$;
