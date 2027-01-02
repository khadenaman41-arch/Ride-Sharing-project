export type VerificationStatus = "unverified" | "pending" | "verified" | "rejected";
export type VehicleType = "bike" | "car";
export type VehicleDocType =
  | "rc"
  | "rc_front"
  | "rc_back"
  | "insurance"
  | "driving_license"
  | "dl_front"
  | "dl_back"
  | "id_proof";
export type RideStatus = "draft" | "active" | "fully_booked" | "started" | "completed" | "cancelled";
export type PaymentMode = "expense_share" | "no_payment";
export type RideType = "regular" | "women_friendly";
export type BookingStatus = "pending" | "accepted" | "rejected" | "cancelled" | "completed";
export type AdminRoleType = "super_admin" | "moderator" | "verifier";
export type ReportStatus = "open" | "under_review" | "resolved" | "dismissed";
export type ReportTargetType = "user" | "ride" | "booking" | "message";

export interface Profile {
  id: string;
  username: string | null;
  full_name: string;
  avatar_url: string | null;
  email: string;
  phone: string | null;
  phone_verified: boolean;
  email_verified: boolean;
  gender: "male" | "female" | "other" | "prefer_not_to_say" | null;
  date_of_birth: string | null;
  city: string | null;
  bio: string | null;
  verification_status: VerificationStatus;
  verification_notes: string | null;
  is_suspended: boolean;
  suspension_reason: string | null;
  average_rating: number;
  total_reviews: number;
  completed_rides_count: number;
  cancellation_count: number;
  created_at: string;
  updated_at: string;
}

export interface PublicProviderProfile {
  id: string;
  full_name: string;
  avatar_url: string | null;
  city: string | null;
  verification_status: VerificationStatus;
  average_rating: number;
  total_reviews: number;
  completed_rides_count: number;
  created_at: string;
}

export interface Vehicle {
  id: string;
  owner_id: string;
  vehicle_type: VehicleType;
  registration_number: string;
  manufacturer: string;
  model: string;
  color: string | null;
  year: number | null;
  max_passenger_capacity: number;
  insurance_policy_number: string | null;
  insurance_expiry: string | null;
  photo_url: string | null;
  verification_status: VerificationStatus;
  rejection_reason: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface VehicleDocument {
  id: string;
  vehicle_id: string;
  owner_id: string;
  doc_type: VehicleDocType;
  storage_path: string;
  document_number: string | null;
  expiry_date: string | null;
  verification_status: VerificationStatus;
  reviewer_id: string | null;
  reviewer_notes: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface RideStop {
  id: string;
  ride_id: string;
  stop_order: number;
  location_name: string;
  lat: number;
  lng: number;
  estimated_arrival_offset_mins: number | null;
  price_from_origin: number | null;
}

export interface Ride {
  id: string;
  provider_id: string;
  vehicle_id: string;
  origin_name: string;
  origin_lat: number;
  origin_lng: number;
  destination_name: string;
  destination_lat: number;
  destination_lng: number;
  pickup_location: string;
  departure_at: string;
  estimated_duration_mins: number | null;
  total_seats: number;
  available_seats: number;
  price_per_seat: number;
  payment_mode: PaymentMode;
  ride_type: RideType;
  luggage_policy: string;
  instructions: string | null;
  helmet_provided: boolean;
  status: RideStatus;
  cancellation_reason: string | null;
  cancelled_at: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface MatchedRideCard {
  ride_id: string;
  provider_id: string;
  provider_name: string;
  provider_avatar: string | null;
  provider_verified: boolean;
  provider_rating: number;
  provider_completed_rides: number;
  vehicle_id: string;
  vehicle_type: VehicleType;
  vehicle_registration_number: string;
  vehicle_manufacturer: string;
  vehicle_model: string;
  vehicle_verified: boolean;
  origin_name: string;
  destination_name: string;
  pickup_location: string;
  departure_at: string;
  available_seats: number;
  total_seats: number;
  price_per_seat: number;
  payment_mode: PaymentMode;
  ride_type: RideType;
  luggage_policy: string;
  helmet_provided: boolean;
  origin_distance_km: number;
  dest_distance_km: number;
  match_score: number;
  total_count: number;
}

export interface Booking {
  id: string;
  ride_id: string;
  passenger_id: string;
  stop_id: string | null;
  seats_requested: number;
  total_amount: number;
  pickup_note: string | null;
  status: BookingStatus;
  otp_verified_at: string | null;
  cancelled_by: string | null;
  cancellation_reason: string | null;
  cancelled_at: string | null;
  accepted_at: string | null;
  rejected_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Conversation {
  id: string;
  booking_id: string;
  ride_id: string;
  provider_id: string;
  passenger_id: string;
  last_message_at: string | null;
  created_at: string;
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  read_at: string | null;
  created_at: string;
}

export interface AppNotification {
  id: string;
  user_id: string;
  type: string;
  title: string;
  body: string;
  entity_type: string | null;
  entity_id: string | null;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
}

export interface Review {
  id: string;
  booking_id: string;
  reviewer_id: string;
  reviewee_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
}

export interface EmergencyContact {
  id: string;
  user_id: string;
  name: string;
  phone: string;
  relationship: string;
  is_primary: boolean;
  created_at: string;
}

export interface Report {
  id: string;
  reporter_id: string;
  reported_user_id: string | null;
  target_type: ReportTargetType;
  target_id: string;
  reason: string;
  details: string | null;
  status: ReportStatus;
  admin_notes: string | null;
  resolved_by: string | null;
  resolved_at: string | null;
  created_at: string;
}

export interface SosAlert {
  id: string;
  user_id: string;
  ride_id: string | null;
  booking_id: string | null;
  latitude: number | null;
  longitude: number | null;
  note: string | null;
  status: "active" | "resolved" | "false_alarm";
  created_at: string;
}

export interface AdminDashboardStats {
  total_users: number;
  active_providers: number;
  total_rides: number;
  active_rides: number;
  completed_rides: number;
  cancelled_rides: number;
  pending_profile_verifications: number;
  pending_vehicle_verifications: number;
  pending_verifications: number;
  total_bookings: number;
  open_reports: number;
  active_sos_alerts: number;
  daily_trends: Array<{
    date: string;
    rides: number;
    bookings: number;
  }>;
}
