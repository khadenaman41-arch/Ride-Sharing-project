import { supabase } from "../lib/supabase";
import type {
  AdminDashboardStats,
  AppNotification,
  Booking,
  Conversation,
  EmergencyContact,
  MatchedRideCard,
  Message,
  Profile,
  PublicProviderProfile,
  Report,
  Review,
  Ride,
  RideStop,
  RideType,
  SosAlert,
  Vehicle,
  VehicleDocType,
  VehicleDocument,
  VehicleType,
} from "../types/domain";

// ============================================================================
// RIDE SEARCH & DETAILS
// ============================================================================

export interface RideSearchParams {
  originLat?: number | null;
  originLng?: number | null;
  destLat?: number | null;
  destLng?: number | null;
  originQuery?: string;
  destQuery?: string;
  travelDate?: string;
  seatsNeeded?: number;
  vehicleType?: VehicleType | "";
  rideType?: RideType | "";
  maxPrice?: number | null;
  maxDetourKm?: number;
  limit?: number;
  offset?: number;
}

export async function searchMatchingRides(params: RideSearchParams): Promise<MatchedRideCard[]> {
  const { data, error } = await supabase.rpc("search_matching_rides", {
    p_origin_lat: params.originLat ?? null,
    p_origin_lng: params.originLng ?? null,
    p_dest_lat: params.destLat ?? null,
    p_dest_lng: params.destLng ?? null,
    p_origin_query: params.originQuery || null,
    p_dest_query: params.destQuery || null,
    p_travel_date: params.travelDate || null,
    p_seats_needed: params.seatsNeeded ?? 1,
    p_vehicle_type: params.vehicleType || null,
    p_ride_type: params.rideType || null,
    p_max_price: params.maxPrice ?? null,
    p_max_detour_km: params.maxDetourKm ?? 30,
    p_limit: params.limit ?? 12,
    p_offset: params.offset ?? 0,
  });

  if (error) throw error;
  return (data ?? []) as MatchedRideCard[];
}

export async function getRideDetails(rideId: string) {
  const { data: ride, error: rideErr } = await supabase
    .from("rides")
    .select("*")
    .eq("id", rideId)
    .single();
  if (rideErr || !ride) throw rideErr ?? new Error("Ride not found");

  const [{ data: stops }, { data: provider }, { data: vehicle }, { data: reviews }] =
    await Promise.all([
      supabase.from("ride_stops").select("*").eq("ride_id", rideId).order("stop_order"),
      supabase
        .from("public_provider_profiles")
        .select("*")
        .eq("id", ride.provider_id)
        .maybeSingle(),
      supabase.from("public_vehicles").select("*").eq("id", ride.vehicle_id).maybeSingle(),
      supabase
        .from("reviews")
        .select("*")
        .eq("reviewee_id", ride.provider_id)
        .order("created_at", { ascending: false })
        .limit(5),
    ]);

  return {
    ride: ride as Ride,
    stops: (stops ?? []) as RideStop[],
    provider: provider as PublicProviderProfile | null,
    vehicle: vehicle as Partial<Vehicle> | null,
    reviews: (reviews ?? []) as Review[],
  };
}

// ============================================================================
// PROVIDER: VEHICLES, DOCUMENTS & RIDES
// ============================================================================

export async function getMyVehicles(ownerId: string): Promise<Vehicle[]> {
  const { data, error } = await supabase
    .from("vehicles")
    .select("*")
    .eq("owner_id", ownerId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as Vehicle[];
}

export async function getVehicleDocuments(vehicleId: string): Promise<VehicleDocument[]> {
  const { data, error } = await supabase
    .from("vehicle_documents")
    .select("*")
    .eq("vehicle_id", vehicleId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as VehicleDocument[];
}

export async function uploadStorageFile(
  bucket: "avatars" | "vehicle-photos" | "vehicle-documents",
  userId: string,
  file: File,
): Promise<string> {
  const ext = file.name.split(".").pop() || "bin";
  const path = `${userId}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
  const { error } = await supabase.storage.from(bucket).upload(path, file, {
    upsert: false,
    contentType: file.type,
  });
  if (error) throw error;

  if (bucket === "vehicle-documents") {
    return path;
  }
  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return data.publicUrl;
}

export async function getSignedDocumentUrl(storagePath: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from("vehicle-documents")
    .createSignedUrl(storagePath, 300);
  if (error || !data?.signedUrl) throw error ?? new Error("Unable to sign document URL");
  return data.signedUrl;
}

export async function upsertVehicleDocument(params: {
  vehicleId: string;
  ownerId: string;
  docType: VehicleDocType;
  storagePath: string;
  documentNumber?: string;
  expiryDate?: string;
}) {
  const { data, error } = await supabase
    .from("vehicle_documents")
    .upsert(
      {
        vehicle_id: params.vehicleId,
        owner_id: params.ownerId,
        doc_type: params.docType,
        storage_path: params.storagePath,
        document_number: params.documentNumber || null,
        expiry_date: params.expiryDate || null,
      },
      { onConflict: "vehicle_id,doc_type" },
    )
    .select()
    .single();
  if (error) throw error;
  return data as VehicleDocument;
}

export async function publishRideWithStops(payload: {
  vehicle_id: string;
  origin_name: string;
  origin_lat: number;
  origin_lng: number;
  destination_name: string;
  destination_lat: number;
  destination_lng: number;
  pickup_location: string;
  departure_at: string;
  total_seats: number;
  price_per_seat: number;
  payment_mode?: "expense_share" | "no_payment";
  ride_type?: RideType;
  luggage_policy: string;
  instructions?: string;
  helmet_provided: boolean;
  estimated_duration_mins?: number;
  status: "draft" | "active";
  stops: Array<{
    stop_order: number;
    location_name: string;
    lat: number;
    lng: number;
    estimated_arrival_offset_mins?: number;
    price_from_origin?: number;
  }>;
}): Promise<string> {
  const { data, error } = await supabase.rpc("publish_ride_with_stops", {
    p_vehicle_id: payload.vehicle_id,
    p_origin_name: payload.origin_name,
    p_origin_lat: payload.origin_lat,
    p_origin_lng: payload.origin_lng,
    p_destination_name: payload.destination_name,
    p_destination_lat: payload.destination_lat,
    p_destination_lng: payload.destination_lng,
    p_pickup_location: payload.pickup_location,
    p_departure_at: payload.departure_at,
    p_total_seats: payload.total_seats,
    p_price_per_seat: payload.payment_mode === "no_payment" ? 0 : payload.price_per_seat,
    p_luggage_policy: payload.luggage_policy,
    p_instructions: payload.instructions ?? null,
    p_helmet_provided: payload.helmet_provided,
    p_estimated_duration_mins: payload.estimated_duration_mins ?? null,
    p_status: payload.status,
    p_stops: payload.stops,
    p_payment_mode: payload.payment_mode ?? "expense_share",
    p_ride_type: payload.ride_type ?? "regular",
  });
  if (error) throw error;
  return data as string;
}

export async function getMyPublishedRides(providerId: string) {
  const { data: rides, error } = await supabase
    .from("rides")
    .select("*, vehicles(vehicle_type, manufacturer, model, registration_number)")
    .eq("provider_id", providerId)
    .order("departure_at", { ascending: false });
  if (error) throw error;
  return rides ?? [];
}

export async function getRideBookingsForProvider(rideId: string) {
  const { data, error } = await supabase
    .from("bookings")
    .select("*")
    .eq("ride_id", rideId)
    .order("created_at", { ascending: false });
  if (error) throw error;

  const bookings = (data ?? []) as Booking[];
  if (bookings.length === 0) return [];

  const passengerIds = [...new Set(bookings.map((b) => b.passenger_id))];
  const { data: passengers } = await supabase
    .from("public_provider_profiles")
    .select("*")
    .in("id", passengerIds);

  const map = new Map<string, PublicProviderProfile>();
  (passengers ?? []).forEach((p: any) => map.set(p.id, p));

  return bookings.map((b) => ({
    ...b,
    passenger: map.get(b.passenger_id) ?? null,
  }));
}

// ============================================================================
// BOOKINGS & LIFECYCLE RPCs
// ============================================================================

export async function createBookingRequest(params: {
  rideId: string;
  seatsRequested: number;
  pickupNote?: string;
  stopId?: string | null;
}) {
  const { data, error } = await supabase.rpc("create_booking_request", {
    p_ride_id: params.rideId,
    p_seats_requested: params.seatsRequested,
    p_pickup_note: params.pickupNote || null,
    p_stop_id: params.stopId || null,
  });
  if (error) throw error;
  return data as Booking;
}

export async function respondToBooking(params: {
  bookingId: string;
  decision: "accepted" | "rejected";
  reason?: string;
}) {
  const { data, error } = await supabase.rpc("respond_to_booking", {
    p_booking_id: params.bookingId,
    p_decision: params.decision,
    p_reason: params.reason || null,
  });
  if (error) throw error;
  return data as Booking;
}

export async function cancelBooking(bookingId: string, reason: string) {
  const { data, error } = await supabase.rpc("cancel_booking", {
    p_booking_id: bookingId,
    p_reason: reason,
  });
  if (error) throw error;
  return data as Booking;
}

export async function cancelRide(rideId: string, reason: string) {
  const { data, error } = await supabase.rpc("cancel_ride", {
    p_ride_id: rideId,
    p_reason: reason,
  });
  if (error) throw error;
  return data as Ride;
}

export async function verifyRideOtp(bookingId: string, otpCode: string) {
  const { data, error } = await supabase.rpc("verify_ride_otp", {
    p_booking_id: bookingId,
    p_otp_code: otpCode,
  });
  if (error) throw error;
  return data as Booking;
}

export async function completeRide(rideId: string) {
  const { data, error } = await supabase.rpc("complete_ride", { p_ride_id: rideId });
  if (error) throw error;
  return data as Ride;
}

export async function getMyBookings(passengerId: string) {
  const { data, error } = await supabase
    .from("bookings")
    .select("*, rides(*)")
    .eq("passenger_id", passengerId)
    .order("created_at", { ascending: false });
  if (error) throw error;

  const rows = data ?? [];
  if (rows.length === 0) return [];

  const bookingIds = rows.map((r: any) => r.id);
  const providerIds = [...new Set(rows.map((r: any) => r.rides?.provider_id).filter(Boolean))];

  const [{ data: otps }, { data: providers }, { data: myReviews }] = await Promise.all([
    supabase.from("booking_pickup_otps").select("*").in("booking_id", bookingIds),
    supabase.from("public_provider_profiles").select("*").in("id", providerIds),
    supabase.from("reviews").select("booking_id").eq("reviewer_id", passengerId),
  ]);

  const otpMap = new Map<string, string>();
  (otps ?? []).forEach((o: any) => otpMap.set(o.booking_id, o.otp_code));

  const providerMap = new Map<string, PublicProviderProfile>();
  (providers ?? []).forEach((p: any) => providerMap.set(p.id, p));

  const reviewedBookings = new Set((myReviews ?? []).map((r: any) => r.booking_id));

  return rows.map((b: any) => ({
    ...b,
    otp_code: otpMap.get(b.id) ?? null,
    provider: b.rides?.provider_id ? providerMap.get(b.rides.provider_id) ?? null : null,
    has_reviewed: reviewedBookings.has(b.id),
  }));
}

export async function getBookingContactDetails(bookingId: string) {
  const { data, error } = await supabase.rpc("get_booking_contact_details", {
    p_booking_id: bookingId,
  });
  if (error) throw error;
  return (data?.[0] ?? null) as {
    provider_id: string;
    provider_name: string;
    provider_phone: string | null;
    passenger_id: string;
    passenger_name: string;
    passenger_phone: string | null;
  } | null;
}

// ============================================================================
// CHAT, NOTIFICATIONS & SAFETY
// ============================================================================

export async function getMyConversations(userId: string) {
  const { data, error } = await supabase
    .from("conversations")
    .select("*, rides(origin_name, destination_name, departure_at)")
    .or(`provider_id.eq.${userId},passenger_id.eq.${userId}`)
    .order("last_message_at", { ascending: false, nullsFirst: false });
  if (error) throw error;

  const list = (data ?? []) as Array<Conversation & { rides: Partial<Ride> | null }>;
  const otherIds = [
    ...new Set(list.map((c) => (c.provider_id === userId ? c.passenger_id : c.provider_id))),
  ];
  const { data: profiles } =
    otherIds.length > 0
      ? await supabase.from("public_provider_profiles").select("*").in("id", otherIds)
      : { data: [] };

  const profileMap = new Map<string, PublicProviderProfile>();
  (profiles ?? []).forEach((p: any) => profileMap.set(p.id, p));

  return list.map((c) => {
    const otherId = c.provider_id === userId ? c.passenger_id : c.provider_id;
    return {
      ...c,
      other_user: profileMap.get(otherId) ?? null,
    };
  });
}

export async function getConversationMessages(conversationId: string): Promise<Message[]> {
  const { data, error } = await supabase
    .from("messages")
    .select("*")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []) as Message[];
}

export async function sendMessage(conversationId: string, senderId: string, body: string) {
  const { data, error } = await supabase
    .from("messages")
    .insert({ conversation_id: conversationId, sender_id: senderId, body: body.trim() })
    .select()
    .single();
  if (error) throw error;
  return data as Message;
}

export async function markMessagesRead(conversationId: string) {
  const { error } = await supabase.rpc("mark_messages_read", {
    p_conversation_id: conversationId,
  });
  if (error) throw error;
}

export async function getNotifications(userId: string): Promise<AppNotification[]> {
  const { data, error } = await supabase
    .from("notifications")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw error;
  return (data ?? []) as AppNotification[];
}

export async function markNotificationRead(id: string) {
  const { error } = await supabase
    .from("notifications")
    .update({ is_read: true, read_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

export async function markAllNotificationsRead(userId: string) {
  const { error } = await supabase
    .from("notifications")
    .update({ is_read: true, read_at: new Date().toISOString() })
    .eq("user_id", userId)
    .eq("is_read", false);
  if (error) throw error;
}

export async function getEmergencyContacts(userId: string): Promise<EmergencyContact[]> {
  const { data, error } = await supabase
    .from("emergency_contacts")
    .select("*")
    .eq("user_id", userId)
    .order("is_primary", { ascending: false });
  if (error) throw error;
  return (data ?? []) as EmergencyContact[];
}

export async function invokeEdgeFunction<T = unknown>(
  fnName: "verify-phone-otp" | "send-notification" | "sos-alert" | "admin-moderation",
  body: Record<string, unknown>,
): Promise<T> {
  const { data, error } = await supabase.functions.invoke(fnName, { body });
  if (error) throw error;
  return data as T;
}

// ============================================================================
// ADMIN APIs
// ============================================================================

export async function getAdminDashboardStats(): Promise<AdminDashboardStats> {
  const { data, error } = await supabase.rpc("get_admin_dashboard_stats");
  if (error) throw error;
  return data as AdminDashboardStats;
}

export async function getAdminUsers(): Promise<Profile[]> {
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw error;
  return (data ?? []) as Profile[];
}

export async function getAdminRides() {
  const { data, error } = await supabase
    .from("rides")
    .select(
      "*, profiles!rides_provider_id_fkey(id, full_name, username, email, phone), vehicles(vehicle_type, registration_number, manufacturer, model), bookings(id, seats_requested, total_amount, status, accepted_at, completed_at, cancelled_at, cancellation_reason, created_at, passenger:profiles!bookings_passenger_id_fkey(id, full_name, username, email, phone, verification_status))",
    )
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw error;
  return data ?? [];
}

export async function getAdminMemberDetails(userId: string) {
  const [{ data: profile, error: profErr }, { data: vehicles }, { data: offeredRides }, { data: bookings }] =
    await Promise.all([
      supabase.from("profiles").select("*").eq("id", userId).single(),
      supabase
        .from("vehicles")
        .select("id, vehicle_type, registration_number, manufacturer, model, color, verification_status")
        .eq("owner_id", userId)
        .order("created_at", { ascending: false }),
      supabase
        .from("rides")
        .select(
          "id, origin_name, destination_name, departure_at, total_seats, available_seats, price_per_seat, payment_mode, status, completed_at, cancelled_at",
        )
        .eq("provider_id", userId)
        .order("departure_at", { ascending: false })
        .limit(10),
      supabase
        .from("bookings")
        .select(
          "id, seats_requested, total_amount, status, accepted_at, completed_at, cancelled_at, cancellation_reason, created_at, rides(id, origin_name, destination_name, departure_at, payment_mode, status, provider:profiles!rides_provider_id_fkey(id, full_name, phone))",
        )
        .eq("passenger_id", userId)
        .order("created_at", { ascending: false })
        .limit(10),
    ]);

  if (profErr) throw profErr;

  return {
    profile: profile as Profile,
    vehicles: vehicles ?? [],
    offeredRides: offeredRides ?? [],
    bookings: bookings ?? [],
  };
}

export async function getAdminBookings() {
  const { data, error } = await supabase
    .from("bookings")
    .select(
      "*, passenger:profiles!bookings_passenger_id_fkey(id, full_name, username, email, phone), rides(id, origin_name, destination_name, departure_at, price_per_seat, payment_mode, ride_type, status, provider:profiles!rides_provider_id_fkey(id, full_name, username, email, phone), vehicles(vehicle_type, registration_number, manufacturer, model))",
    )
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) throw error;
  return data ?? [];
}

export async function getPendingVerifications() {
  const [{ data: profiles }, { data: vehicles }, { data: documents }] = await Promise.all([
    supabase
      .from("profiles")
      .select("*")
      .in("verification_status", ["pending", "unverified"])
      .order("created_at", { ascending: false }),
    supabase
      .from("vehicles")
      .select("*, profiles!vehicles_owner_id_fkey(id, full_name, email, phone)")
      .eq("verification_status", "pending")
      .order("created_at", { ascending: false }),
    supabase
      .from("vehicle_documents")
      .select("*, vehicles(registration_number, vehicle_type, profiles!vehicles_owner_id_fkey(id, full_name))")
      .eq("verification_status", "pending")
      .order("created_at", { ascending: false }),
  ]);

  return {
    profiles: (profiles ?? []) as Profile[],
    vehicles: vehicles ?? [],
    documents: (documents ?? []) as VehicleDocument[],
  };
}

export async function getAdminReportsAndSos() {
  const [{ data: reports }, { data: sos }] = await Promise.all([
    supabase.from("reports").select("*").order("created_at", { ascending: false }).limit(100),
    supabase.from("sos_alerts").select("*").order("created_at", { ascending: false }).limit(100),
  ]);
  return {
    reports: (reports ?? []) as Report[],
    sosAlerts: (sos ?? []) as SosAlert[],
  };
}

export async function getAdminDashboardInsights() {
  const [
    { data: stats, error: statsErr },
    { data: profiles },
    { data: vehicles },
    { data: rides },
    { data: bookings },
    { data: documents },
    { data: reports },
    { data: sosAlerts },
  ] = await Promise.all([
    supabase.rpc("get_admin_dashboard_stats"),
    supabase
      .from("profiles")
      .select(
        "id, full_name, username, email, phone, city, verification_status, is_suspended, completed_rides_count, cancellation_count, average_rating, total_reviews, created_at",
      )
      .order("created_at", { ascending: false })
      .limit(500),
    supabase
      .from("vehicles")
      .select("id, owner_id, vehicle_type, registration_number, verification_status, created_at")
      .limit(500),
    supabase
      .from("rides")
      .select(
        "id, provider_id, vehicle_id, origin_name, destination_name, departure_at, total_seats, available_seats, price_per_seat, payment_mode, ride_type, status, completed_at, cancelled_at, created_at, provider:profiles!rides_provider_id_fkey(id, full_name, username, phone), vehicles(vehicle_type, registration_number)",
      )
      .order("created_at", { ascending: false })
      .limit(500),
    supabase
      .from("bookings")
      .select(
        "id, ride_id, passenger_id, seats_requested, total_amount, status, accepted_at, completed_at, cancelled_at, created_at, passenger:profiles!bookings_passenger_id_fkey(id, full_name, username, phone), rides(origin_name, destination_name, payment_mode, provider:profiles!rides_provider_id_fkey(id, full_name))",
      )
      .order("created_at", { ascending: false })
      .limit(500),
    supabase.from("vehicle_documents").select("id, verification_status").limit(500),
    supabase.from("reports").select("id, status, created_at").limit(200),
    supabase.from("sos_alerts").select("id, status, created_at").limit(200),
  ]);

  if (statsErr) throw statsErr;

  return {
    stats: stats as AdminDashboardStats,
    profiles: (profiles ?? []) as any[],
    vehicles: (vehicles ?? []) as any[],
    rides: (rides ?? []) as any[],
    bookings: (bookings ?? []) as any[],
    documents: (documents ?? []) as any[],
    reports: (reports ?? []) as any[],
    sosAlerts: (sosAlerts ?? []) as any[],
  };
}
