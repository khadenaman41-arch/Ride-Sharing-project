# SafarSaathi — Shared API & RPC Contract

This document defines the contract between the **Supabase Backend** (`supabase/`) and **React Frontend** (`frontend/`), so both can be developed independently and integrated cleanly.

---

## 1. Security & Access Model
- Frontend uses **only** `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY`.
- `SUPABASE_SERVICE_ROLE_KEY` is **only** used inside Supabase Edge Functions.
- Public ride search queries `public.public_provider_profiles` (view) or RPC `search_matching_rides` so private fields (`phone`, `email`, `date_of_birth`) are never exposed publicly.
- Confirmed passengers and providers can view each other's contact phone number via the `get_booking_contact_details` RPC or authorized booking queries only after a booking is `accepted`.

---

## 2. Core PostgreSQL RPC Functions

### `search_matching_rides`
Rule-based deterministic ride matching engine.
- **Parameters:**
  - `p_origin_lat` (`double precision`, nullable)
  - `p_origin_lng` (`double precision`, nullable)
  - `p_dest_lat` (`double precision`, nullable)
  - `p_dest_lng` (`double precision`, nullable)
  - `p_origin_query` (`text`, nullable)
  - `p_dest_query` (`text`, nullable)
  - `p_travel_date` (`date`, nullable)
  - `p_seats_needed` (`integer`, default `1`)
  - `p_vehicle_type` (`vehicle_type`, nullable: `'bike' | 'car'`)
  - `p_max_price` (`numeric`, nullable)
  - `p_max_detour_km` (`double precision`, default `25`)
  - `p_limit` (`integer`, default `20`)
  - `p_offset` (`integer`, default `0`)
- **Returns:** Matching `active` rides with `match_score`, `origin_distance_km`, `dest_distance_km`, provider safe summary (`provider_name`, `provider_avatar`, `provider_verified`, `provider_rating`, `provider_completed_rides`), vehicle summary (`vehicle_type`, `manufacturer`, `model`, `vehicle_verified`), and total count for pagination.

### `publish_ride_with_stops`
Creates a ride and its intermediate stops atomically after verifying profile + vehicle eligibility.
- **Parameters:** `p_vehicle_id`, `p_origin_name`, `p_origin_lat`, `p_origin_lng`, `p_destination_name`, `p_destination_lat`, `p_destination_lng`, `p_pickup_location`, `p_departure_at`, `p_total_seats`, `p_price_per_seat`, `p_luggage_policy`, `p_instructions`, `p_status` (`'draft' | 'active'`), `p_stops` (`jsonb` array).
- **Guards:** Caller must be `verification_status = 'verified'`, not suspended, and own the `verified` vehicle. Bike rides strictly enforce `total_seats = 1`.

### `create_booking_request`
Atomically creates a `pending` booking request.
- **Parameters:** `p_ride_id` (`uuid`), `p_seats_requested` (`integer`), `p_pickup_note` (`text`, nullable), `p_stop_id` (`uuid`, nullable).
- **Guards (inside `FOR UPDATE` row lock):**
  - Ride must exist and have `status = 'active'`.
  - Passenger cannot be the ride's provider.
  - Neither user may have blocked the other (`blocked_users`).
  - `available_seats >= p_seats_requested` and `p_seats_requested >= 1`.
  - Prevents duplicate active/pending booking by the same passenger on the same ride.
  - Inserts notification for the ride provider.

### `respond_to_booking`
Provider accepts or rejects a `pending` booking atomically.
- **Parameters:** `p_booking_id` (`uuid`), `p_decision` (`'accepted' | 'rejected'`), `p_reason` (`text`, nullable).
- **Behavior on `'accepted'`:**
  - Locks ride & booking `FOR UPDATE`.
  - Verifies `ride.available_seats >= booking.seats_requested`.
  - Decrements `rides.available_seats`; sets `rides.status = 'fully_booked'` if `available_seats = 0`.
  - Generates a 4-digit `ride_otp_code` on the booking.
  - Creates a row in `conversations` (`booking_id`, `ride_id`, `provider_id`, `passenger_id`).
  - Creates an in-app notification for the passenger.

### `cancel_booking`
Passenger or provider cancels a `pending` or `accepted` booking.
- **Parameters:** `p_booking_id` (`uuid`), `p_reason` (`text`).
- **Behavior:** If booking was `accepted`, atomically restores `rides.available_seats` and reverts `rides.status` from `'fully_booked'` back to `'active'` (if departure hasn't passed). Records cancellation audit details and notifies the other party.

### `cancel_ride`
Provider cancels a ride with a mandatory reason.
- **Parameters:** `p_ride_id` (`uuid`), `p_reason` (`text`).
- **Behavior:** Marks ride `'cancelled'`, cancels all `pending`/`accepted` bookings with reason, and notifies all affected passengers.

### `verify_ride_otp_and_start` / `complete_ride`
- `verify_ride_otp(p_booking_id, p_otp_code)`: Provider verifies passenger's 4-digit OTP at pickup; marks `otp_verified_at` and transitions ride to `'started'` if still `'active'`/`'fully_booked'`.
- `complete_ride(p_ride_id)`: Provider marks ride `'completed'`, transitions all `'accepted'` bookings to `'completed'`, increments `completed_rides_count` on provider & confirmed passengers.

### `mark_messages_read`
- `mark_messages_read(p_conversation_id)`: Marks unread incoming messages in a conversation as read (`read_at = now()`).

### `get_admin_dashboard_stats`
- Requires `is_admin()`. Returns counts for total users, active providers, total/active/completed/cancelled rides, pending verifications, total bookings, open reports, and daily ride/booking series for charts.

---

## 3. Supabase Edge Functions

| Function | Method | Auth | Purpose |
|---|---|---|---|
| `/functions/v1/verify-phone-otp` | `POST` | User JWT | Actions: `send` (rate-limited OTP generation & SMS dispatch) and `verify` (validates OTP and sets `profiles.phone_verified = true`). |
| `/functions/v1/send-notification` | `POST` | User JWT or Service | Dispatches in-app notification + optional Email (Resend) + optional FCM Push. |
| `/functions/v1/sos-alert` | `POST` | User JWT | Records SOS emergency event on an active/started ride, notifies emergency contacts & admins. Clearly marked as user safety alert (not real emergency dispatch). |
| `/functions/v1/admin-moderation` | `POST` | Admin JWT | Verifies `admin_roles`. Actions: `verify_profile`, `verify_vehicle`, `suspend_user`, `unsuspend_user`, `resolve_report`. |

---

## 4. Storage Buckets

| Bucket | Visibility | Contents | Access Policy |
|---|---|---|---|
| `avatars` | Public read, Authenticated write | Profile photos | Owner can upload/update/delete under `{user_id}/*` |
| `vehicle-photos` | Public read, Authenticated write | Vehicle images | Owner can upload/update/delete under `{user_id}/*` |
| `vehicle-documents` | **Private** | RC, Insurance, Driving License, ID | Owner + Verified Admins only (via signed URLs) |
