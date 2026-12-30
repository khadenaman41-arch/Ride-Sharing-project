-- ============================================================================
-- Migration 0008: Row Level Security (RLS) Policies & Safe Projections
-- ============================================================================

-- Safe public vehicle view (omits registration_number and insurance_policy_number)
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
  created_at
FROM public.vehicles
WHERE is_active = true;

GRANT SELECT ON public.public_provider_profiles TO anon, authenticated;
GRANT SELECT ON public.public_vehicles TO anon, authenticated;

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vehicle_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rides ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ride_stops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_pickup_otps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fcm_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.emergency_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blocked_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.phone_verification_otps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sos_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- 1. PROFILES
CREATE POLICY "profiles_select_own_or_admin"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id OR public.is_admin());

CREATE POLICY "profiles_insert_own"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

CREATE POLICY "profiles_update_own_or_admin"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id OR public.is_admin())
  WITH CHECK (auth.uid() = id OR public.is_admin());

CREATE POLICY "profiles_delete_super_admin"
  ON public.profiles FOR DELETE
  USING (public.has_admin_role(ARRAY['super_admin']::public.admin_role_type[]));

-- 2. ADMIN ROLES
CREATE POLICY "admin_roles_select_self_or_admin"
  ON public.admin_roles FOR SELECT
  USING (auth.uid() = user_id OR public.is_admin());

CREATE POLICY "admin_roles_manage_super_admin"
  ON public.admin_roles FOR ALL
  USING (public.has_admin_role(ARRAY['super_admin']::public.admin_role_type[]))
  WITH CHECK (public.has_admin_role(ARRAY['super_admin']::public.admin_role_type[]));

-- 3. VEHICLES (full details for owner, admin, or confirmed booking passenger)
CREATE POLICY "vehicles_select_authorized"
  ON public.vehicles FOR SELECT
  USING (
    owner_id = auth.uid()
    OR public.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.rides r
      JOIN public.bookings b ON b.ride_id = r.id
      WHERE r.vehicle_id = vehicles.id
        AND b.passenger_id = auth.uid()
        AND b.status IN ('accepted', 'completed')
    )
  );

CREATE POLICY "vehicles_insert_own"
  ON public.vehicles FOR INSERT
  WITH CHECK (owner_id = auth.uid());

CREATE POLICY "vehicles_update_own_or_admin"
  ON public.vehicles FOR UPDATE
  USING (owner_id = auth.uid() OR public.is_admin())
  WITH CHECK (owner_id = auth.uid() OR public.is_admin());

CREATE POLICY "vehicles_delete_own_or_admin"
  ON public.vehicles FOR DELETE
  USING (owner_id = auth.uid() OR public.is_admin());

-- 4. VEHICLE DOCUMENTS (strictly private to owner & admin)
CREATE POLICY "vehicle_docs_select_owner_or_admin"
  ON public.vehicle_documents FOR SELECT
  USING (owner_id = auth.uid() OR public.is_admin());

CREATE POLICY "vehicle_docs_insert_owner"
  ON public.vehicle_documents FOR INSERT
  WITH CHECK (owner_id = auth.uid());

CREATE POLICY "vehicle_docs_update_owner_or_admin"
  ON public.vehicle_documents FOR UPDATE
  USING (owner_id = auth.uid() OR public.is_admin())
  WITH CHECK (owner_id = auth.uid() OR public.is_admin());

CREATE POLICY "vehicle_docs_delete_owner_or_admin"
  ON public.vehicle_documents FOR DELETE
  USING (owner_id = auth.uid() OR public.is_admin());

-- 5. RIDES
CREATE POLICY "rides_select_public_or_participant"
  ON public.rides FOR SELECT
  USING (
    status IN ('active', 'fully_booked')
    OR provider_id = auth.uid()
    OR public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.ride_id = rides.id
        AND b.passenger_id = auth.uid()
    )
  );

CREATE POLICY "rides_insert_provider"
  ON public.rides FOR INSERT
  WITH CHECK (provider_id = auth.uid());

CREATE POLICY "rides_update_provider_draft_or_admin"
  ON public.rides FOR UPDATE
  USING (
    (provider_id = auth.uid() AND status IN ('draft', 'active'))
    OR public.is_admin()
  )
  WITH CHECK (
    (provider_id = auth.uid() AND status IN ('draft', 'active'))
    OR public.is_admin()
  );

CREATE POLICY "rides_delete_draft_or_admin"
  ON public.rides FOR DELETE
  USING (
    (provider_id = auth.uid() AND status = 'draft')
    OR public.is_admin()
  );

-- 6. RIDE STOPS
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
          OR EXISTS (
            SELECT 1 FROM public.bookings b
            WHERE b.ride_id = r.id AND b.passenger_id = auth.uid()
          )
        )
    )
  );

CREATE POLICY "ride_stops_manage_provider_or_admin"
  ON public.ride_stops FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.rides r
      WHERE r.id = ride_stops.ride_id
        AND (r.provider_id = auth.uid() OR public.is_admin())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.rides r
      WHERE r.id = ride_stops.ride_id
        AND (r.provider_id = auth.uid() OR public.is_admin())
    )
  );

-- 7. BOOKINGS (mutations enforced via atomic RPCs; reads scoped to participants & admin)
CREATE POLICY "bookings_select_participants_or_admin"
  ON public.bookings FOR SELECT
  USING (
    passenger_id = auth.uid()
    OR public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.rides r
      WHERE r.id = bookings.ride_id AND r.provider_id = auth.uid()
    )
  );

CREATE POLICY "bookings_admin_manage"
  ON public.bookings FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 8. BOOKING PICKUP OTPS (strictly passenger-only read)
CREATE POLICY "booking_otps_select_passenger"
  ON public.booking_pickup_otps FOR SELECT
  USING (passenger_id = auth.uid());

-- 9. CONVERSATIONS
CREATE POLICY "conversations_select_participants_or_admin"
  ON public.conversations FOR SELECT
  USING (
    provider_id = auth.uid()
    OR passenger_id = auth.uid()
    OR public.is_admin()
  );

-- 10. MESSAGES
CREATE POLICY "messages_select_participants_or_admin"
  ON public.messages FOR SELECT
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.id = messages.conversation_id
        AND (c.provider_id = auth.uid() OR c.passenger_id = auth.uid())
    )
  );

CREATE POLICY "messages_insert_participant_not_blocked"
  ON public.messages FOR INSERT
  WITH CHECK (
    sender_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.conversations c
      JOIN public.profiles p ON p.id = auth.uid()
      WHERE c.id = messages.conversation_id
        AND p.is_suspended = false
        AND (c.provider_id = auth.uid() OR c.passenger_id = auth.uid())
        AND NOT EXISTS (
          SELECT 1 FROM public.blocked_users bu
          WHERE (bu.blocker_id = c.provider_id AND bu.blocked_id = c.passenger_id)
             OR (bu.blocker_id = c.passenger_id AND bu.blocked_id = c.provider_id)
        )
    )
  );

-- 11. NOTIFICATIONS
CREATE POLICY "notifications_select_own"
  ON public.notifications FOR SELECT
  USING (user_id = auth.uid() OR public.is_admin());

CREATE POLICY "notifications_update_own"
  ON public.notifications FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "notifications_delete_own"
  ON public.notifications FOR DELETE
  USING (user_id = auth.uid());

-- 12. FCM TOKENS
CREATE POLICY "fcm_tokens_own_crud"
  ON public.fcm_tokens FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- 13. REVIEWS
CREATE POLICY "reviews_select_public"
  ON public.reviews FOR SELECT
  USING (true);

CREATE POLICY "reviews_insert_own"
  ON public.reviews FOR INSERT
  WITH CHECK (reviewer_id = auth.uid());

CREATE POLICY "reviews_delete_admin"
  ON public.reviews FOR DELETE
  USING (public.is_admin());

-- 14. EMERGENCY CONTACTS
CREATE POLICY "emergency_contacts_own_crud"
  ON public.emergency_contacts FOR ALL
  USING (user_id = auth.uid() OR public.is_admin())
  WITH CHECK (user_id = auth.uid());

-- 15. REPORTS
CREATE POLICY "reports_select_own_or_admin"
  ON public.reports FOR SELECT
  USING (reporter_id = auth.uid() OR public.is_admin());

CREATE POLICY "reports_insert_own"
  ON public.reports FOR INSERT
  WITH CHECK (reporter_id = auth.uid());

CREATE POLICY "reports_update_admin"
  ON public.reports FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 16. BLOCKED USERS
CREATE POLICY "blocked_users_own_crud"
  ON public.blocked_users FOR ALL
  USING (blocker_id = auth.uid() OR public.is_admin())
  WITH CHECK (blocker_id = auth.uid());

-- 17. PHONE VERIFICATION OTPS (no client access; Edge Functions use service_role)
CREATE POLICY "phone_otps_deny_clients"
  ON public.phone_verification_otps FOR ALL
  USING (false)
  WITH CHECK (false);

-- 18. SOS ALERTS
CREATE POLICY "sos_alerts_select_own_or_admin"
  ON public.sos_alerts FOR SELECT
  USING (user_id = auth.uid() OR public.is_admin());

CREATE POLICY "sos_alerts_insert_own"
  ON public.sos_alerts FOR INSERT
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "sos_alerts_update_admin"
  ON public.sos_alerts FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 19. AUDIT LOGS
CREATE POLICY "audit_logs_select_admin"
  ON public.audit_logs FOR SELECT
  USING (public.is_admin());
