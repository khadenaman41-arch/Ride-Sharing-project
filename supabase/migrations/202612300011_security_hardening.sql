-- ============================================================================
-- Migration 0011: Security Hardening (Search Paths & RPC Execute Grants)
-- ============================================================================

-- Fix mutable search_path on utility functions
ALTER FUNCTION public.set_updated_at() SET search_path = public;
ALTER FUNCTION public.haversine_km(double precision, double precision, double precision, double precision) SET search_path = public;

-- Revoke anon execute on authenticated-only RPCs
REVOKE EXECUTE ON FUNCTION public.publish_ride_with_stops(uuid, text, double precision, double precision, text, double precision, double precision, text, timestamptz, integer, numeric, text, text, boolean, integer, public.ride_status, jsonb) FROM anon;
REVOKE EXECUTE ON FUNCTION public.create_booking_request(uuid, integer, text, uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.respond_to_booking(uuid, public.booking_status, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.cancel_booking(uuid, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.cancel_ride(uuid, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.verify_ride_otp(uuid, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.complete_ride(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.mark_messages_read(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_booking_contact_details(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_admin_dashboard_stats() FROM anon;

-- Trigger functions do not need direct API RPC execution by anon or authenticated
REVOKE EXECUTE ON FUNCTION public.guard_profile_sensitive_columns() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.guard_vehicle_mutations() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.guard_vehicle_document_mutations() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.validate_ride_before_write() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_auth_user() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_auth_user_updated() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_message() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.validate_and_sync_review() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.recompute_profile_rating() FROM anon, authenticated;
