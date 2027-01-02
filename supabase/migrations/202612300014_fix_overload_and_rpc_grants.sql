-- 1. Remove obsolete 17-arg publish_ride_with_stops overload that causes PGRST203 ambiguous RPC errors
DROP FUNCTION IF EXISTS public.publish_ride_with_stops(
  uuid, text, double precision, double precision,
  text, double precision, double precision, text,
  timestamptz, integer, numeric, text, text, boolean,
  integer, public.ride_status, jsonb
);

-- 2. Restrict EXECUTE on authenticated-only SECURITY DEFINER RPCs
REVOKE EXECUTE ON FUNCTION public.publish_ride_with_stops(
  uuid, text, double precision, double precision,
  text, double precision, double precision, text,
  timestamptz, integer, numeric, text, text, boolean,
  integer, public.ride_status, jsonb, text
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.publish_ride_with_stops(
  uuid, text, double precision, double precision,
  text, double precision, double precision, text,
  timestamptz, integer, numeric, text, text, boolean,
  integer, public.ride_status, jsonb, text
) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.create_booking_request(uuid, integer, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_booking_request(uuid, integer, text, uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.respond_to_booking(uuid, public.booking_status, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.respond_to_booking(uuid, public.booking_status, text) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.cancel_booking(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_booking(uuid, text) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.cancel_ride(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_ride(uuid, text) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.verify_ride_otp(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.verify_ride_otp(uuid, text) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.complete_ride(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_ride(uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.mark_messages_read(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_messages_read(uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.get_booking_contact_details(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_booking_contact_details(uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.get_admin_dashboard_stats() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_admin_dashboard_stats() TO authenticated;

-- 3. Restrict EXECUTE on trigger-only SECURITY DEFINER functions (not meant for REST RPC calls)
REVOKE EXECUTE ON FUNCTION public.guard_profile_sensitive_columns() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.guard_vehicle_document_mutations() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.guard_vehicle_mutations() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_auth_user_updated() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_auth_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_message() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.recompute_profile_rating() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.validate_and_sync_review() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.validate_ride_before_write() FROM PUBLIC, anon, authenticated;

-- Ensure public ride search stays accessible to both anonymous and signed-in users
GRANT EXECUTE ON FUNCTION public.search_matching_rides(
  double precision, double precision, double precision, double precision,
  text, text, date, integer, public.vehicle_type, numeric, double precision, integer, integer
) TO anon, authenticated;
