import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { corsHeaders, errorResponse, jsonResponse } from "../_shared/cors.ts";
import { getAuthenticatedUser, requireAdmin } from "../_shared/supabaseAdmin.ts";

type AdminAction =
  | "verify_profile"
  | "verify_vehicle"
  | "verify_document"
  | "suspend_user"
  | "unsuspend_user"
  | "resolve_report"
  | "resolve_sos";

interface AdminModerationBody {
  action: AdminAction;
  target_id: string;
  status?: "verified" | "rejected" | "resolved" | "dismissed" | "under_review" | "false_alarm";
  notes?: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { user, adminClient } = await getAuthenticatedUser(req);
    const adminRole = await requireAdmin(adminClient, user.id);

    const payload = (await req.json()) as AdminModerationBody;
    if (!payload.action || !payload.target_id) {
      return errorResponse("action and target_id are required", 400);
    }

    const nowIso = new Date().toISOString();

    switch (payload.action) {
      case "verify_profile": {
        if (payload.status !== "verified" && payload.status !== "rejected") {
          return errorResponse("status must be 'verified' or 'rejected'", 400);
        }
        const { error } = await adminClient
          .from("profiles")
          .update({
            verification_status: payload.status,
            verification_notes: payload.notes ?? null,
          })
          .eq("id", payload.target_id);
        if (error) throw new Error(error.message);

        await adminClient.from("notifications").insert({
          user_id: payload.target_id,
          type: "verification_update",
          title: `Profile verification ${payload.status}`,
          body:
            payload.status === "verified"
              ? "Your SafarSaathi profile has been verified! You can now verify a vehicle and publish rides."
              : `Your profile verification was rejected. ${payload.notes ?? "Please check your details."}`,
          entity_type: "profile",
          entity_id: payload.target_id,
        });
        break;
      }

      case "verify_vehicle": {
        if (payload.status !== "verified" && payload.status !== "rejected") {
          return errorResponse("status must be 'verified' or 'rejected'", 400);
        }
        const { data: vehicle, error } = await adminClient
          .from("vehicles")
          .update({
            verification_status: payload.status,
            rejection_reason: payload.status === "rejected" ? (payload.notes ?? "Document mismatch") : null,
          })
          .eq("id", payload.target_id)
          .select("owner_id, manufacturer, model")
          .single();
        if (error || !vehicle) throw new Error(error?.message ?? "Vehicle not found");

        await adminClient.from("notifications").insert({
          user_id: vehicle.owner_id,
          type: "verification_update",
          title: `Vehicle ${payload.status}: ${vehicle.manufacturer} ${vehicle.model}`,
          body:
            payload.status === "verified"
              ? "Your vehicle is verified and eligible to publish rides."
              : `Your vehicle verification was rejected. ${payload.notes ?? ""}`,
          entity_type: "vehicle",
          entity_id: payload.target_id,
        });
        break;
      }

      case "verify_document": {
        if (payload.status !== "verified" && payload.status !== "rejected") {
          return errorResponse("status must be 'verified' or 'rejected'", 400);
        }
        const { error } = await adminClient
          .from("vehicle_documents")
          .update({
            verification_status: payload.status,
            reviewer_id: user.id,
            reviewer_notes: payload.notes ?? null,
            reviewed_at: nowIso,
          })
          .eq("id", payload.target_id);
        if (error) throw new Error(error.message);
        break;
      }

      case "suspend_user": {
        if (!["super_admin", "moderator"].includes(adminRole)) {
          return errorResponse("FORBIDDEN: Insufficient admin role to suspend users", 403);
        }
        if (payload.target_id === user.id) {
          return errorResponse("You cannot suspend your own account", 400);
        }
        const { error } = await adminClient
          .from("profiles")
          .update({
            is_suspended: true,
            suspension_reason: payload.notes ?? "Suspended by platform moderation",
          })
          .eq("id", payload.target_id);
        if (error) throw new Error(error.message);
        break;
      }

      case "unsuspend_user": {
        if (!["super_admin", "moderator"].includes(adminRole)) {
          return errorResponse("FORBIDDEN: Insufficient admin role", 403);
        }
        const { error } = await adminClient
          .from("profiles")
          .update({
            is_suspended: false,
            suspension_reason: null,
          })
          .eq("id", payload.target_id);
        if (error) throw new Error(error.message);
        break;
      }

      case "resolve_report": {
        const nextStatus = payload.status ?? "resolved";
        if (!["under_review", "resolved", "dismissed"].includes(nextStatus)) {
          return errorResponse("Invalid report status", 400);
        }
        const { error } = await adminClient
          .from("reports")
          .update({
            status: nextStatus,
            admin_notes: payload.notes ?? null,
            resolved_by: user.id,
            resolved_at: nextStatus === "under_review" ? null : nowIso,
          })
          .eq("id", payload.target_id);
        if (error) throw new Error(error.message);
        break;
      }

      case "resolve_sos": {
        const nextStatus = payload.status === "false_alarm" ? "false_alarm" : "resolved";
        const { error } = await adminClient
          .from("sos_alerts")
          .update({
            status: nextStatus,
            resolved_by: user.id,
            resolved_at: nowIso,
          })
          .eq("id", payload.target_id);
        if (error) throw new Error(error.message);
        break;
      }

      default:
        return errorResponse("Unsupported admin action", 400);
    }

    await adminClient.from("audit_logs").insert({
      actor_id: user.id,
      action: payload.action,
      target_table: payload.action.includes("vehicle")
        ? "vehicles"
        : payload.action.includes("document")
        ? "vehicle_documents"
        : payload.action.includes("report")
        ? "reports"
        : payload.action.includes("sos")
        ? "sos_alerts"
        : "profiles",
      target_id: payload.target_id,
      metadata: { status: payload.status ?? null, notes: payload.notes ?? null, admin_role: adminRole },
    });

    return jsonResponse({ success: true, action: payload.action, target_id: payload.target_id });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unexpected error";
    const status = msg.startsWith("UNAUTHORIZED") ? 401 : msg.startsWith("FORBIDDEN") ? 403 : 400;
    return errorResponse(msg, status);
  }
});
