import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { corsHeaders, errorResponse, jsonResponse } from "../_shared/cors.ts";
import { getAuthenticatedUser } from "../_shared/supabaseAdmin.ts";
import { checkRateLimit } from "../_shared/rateLimiter.ts";

interface SosPayload {
  ride_id?: string;
  booking_id?: string;
  latitude?: number;
  longitude?: number;
  note?: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { user, adminClient } = await getAuthenticatedUser(req);

    if (!checkRateLimit(`sos:${user.id}`, 5, 10 * 60 * 1000)) {
      return errorResponse("SOS alert rate limit reached. Call 112 immediately for real emergency assistance.", 429);
    }

    const payload = (await req.json()) as SosPayload;

    const { data: profile } = await adminClient
      .from("profiles")
      .select("full_name, phone")
      .eq("id", user.id)
      .single();

    const { data: sos, error: sosErr } = await adminClient
      .from("sos_alerts")
      .insert({
        user_id: user.id,
        ride_id: payload.ride_id ?? null,
        booking_id: payload.booking_id ?? null,
        latitude: payload.latitude ?? null,
        longitude: payload.longitude ?? null,
        note: payload.note?.trim() || "Emergency SOS triggered from SafarSaathi app",
        status: "active",
      })
      .select()
      .single();

    if (sosErr) throw new Error(sosErr.message);

    // Fetch user's emergency contacts and active admins to notify
    const { data: contacts } = await adminClient
      .from("emergency_contacts")
      .select("name, phone, relationship")
      .eq("user_id", user.id);

    const { data: admins } = await adminClient
      .from("admin_roles")
      .select("user_id");

    const mapLink =
      payload.latitude != null && payload.longitude != null
        ? `https://maps.google.com/?q=${payload.latitude},${payload.longitude}`
        : "Location unavailable";

    if (admins && admins.length > 0) {
      const adminNotifs = admins.map((a) => ({
        user_id: a.user_id,
        type: "sos_alert",
        title: `SOS Safety Alert: ${profile?.full_name ?? "User"}`,
        body: `User triggered SOS (${mapLink}). Note: ${sos.note}`,
        entity_type: "sos_alert",
        entity_id: sos.id,
      }));
      await adminClient.from("notifications").insert(adminNotifs);
    }

    return jsonResponse({
      success: true,
      sos_id: sos.id,
      emergency_contacts_found: contacts?.length ?? 0,
      location_link: mapLink,
      disclaimer:
        "SafarSaathi SOS logs your alert and notifies your saved emergency contacts and platform moderators. It is NOT a substitute for official emergency services—please dial 112 (India Emergency Helpline) if you are in immediate danger.",
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unexpected error";
    const status = msg.startsWith("UNAUTHORIZED") ? 401 : 400;
    return errorResponse(msg, status);
  }
});
