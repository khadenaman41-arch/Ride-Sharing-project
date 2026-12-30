# SafarSaathi — Backend Architecture & Security Notes

## 1. Database Tables (14 Normalized Core Tables + Supporting Security Tables)
1. `profiles` — User identity, verification status, rating summary, suspension flag.
2. `vehicles` — Bike/car metadata, capacity constraints, verification status.
3. `vehicle_documents` — Private RC, insurance, license & ID document pointers.
4. `rides` — Published journeys with coordinates, seat counters, price, status.
5. `ride_stops` — Ordered intermediate stops for route matching.
6. `bookings` — Seat reservation requests, atomic status transitions, pickup OTP.
7. `conversations` — 1:1 thread per booking between provider and passenger.
8. `messages` — Realtime chat messages with read timestamps.
9. `notifications` — In-app notification inbox + delivery metadata.
10. `reviews` — Post-completion ratings (1–5) and feedback.
11. `emergency_contacts` — Trusted contacts for Trip Share and SOS alerts.
12. `reports` — User/ride/chat abuse reports and resolution workflow.
13. `blocked_users` — Mutual interaction block between users.
14. `admin_roles` — Elevated roles (`super_admin`, `moderator`, `verifier`).

Supporting internal tables:
- `phone_verification_otps` — Short-lived hashed OTPs for mobile verification & rate limiting.
- `sos_alerts` — Audit trail of triggered SOS safety alerts.
- `fcm_tokens` — Device tokens for Firebase Cloud Messaging.
- `audit_logs` — Immutable log of admin moderation and verification actions.

## 2. Rule-Based Matching Design (Future AI-Ready)
The `search_matching_rides` RPC computes a deterministic `match_score` (0–100) using:
- Origin proximity (Haversine distance to ride origin or matching intermediate stop)
- Destination proximity (Haversine distance to ride destination or subsequent intermediate stop)
- Time compatibility (proximity to requested travel date/time)
- Provider trust score (verified status & average rating)

Because scoring is encapsulated in a clean function returning ranked `ride_id`s with component distances, an external AI ranking Edge Function can later re-rank or personalize top candidates without changing database tables or frontend contracts.
