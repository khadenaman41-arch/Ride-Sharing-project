import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { corsHeaders, errorResponse, jsonResponse } from "../_shared/cors.ts";
import { getAdminClient, getAuthenticatedUser, requireAdmin } from "../_shared/supabaseAdmin.ts";

interface NotificationPayload {
  user_id: string;
  type: string;
  title: string;
  body: string;
  entity_type?: string;
  entity_id?: string;
  send_email?: boolean;
  send_push?: boolean;
}

async function sendEmailIfConfigured(toEmail: string, subject: string, bodyText: string): Promise<boolean> {
  const apiKey = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("EMAIL_FROM") ?? "SafarSaathi <noreply@safarsaathi.example.com>";
  if (!apiKey || !toEmail) return false;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [toEmail],
      subject: `SafarSaathi: ${subject}`,
      text: bodyText,
    }),
  });
  return res.ok;
}

async function sendFcmIfConfigured(tokens: string[], title: string, body: string): Promise<number> {
  const serverKey = Deno.env.get("FCM_SERVER_KEY");
  if (!serverKey || tokens.length === 0) return 0;

  let sent = 0;
  for (const token of tokens) {
    const res = await fetch("https://fcm.googleapis.com/fcm/send", {
      method: "POST",
      headers: {
        Authorization: `key=${serverKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        to: token,
        notification: { title, body },
      }),
    });
    if (res.ok) sent += 1;
  }
  return sent;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    let adminClient = getAdminClient();

    // Allow internal service-role calls OR authenticated admin callers
    if (authHeader !== `Bearer ${serviceRoleKey}`) {
      const auth = await getAuthenticatedUser(req);
      adminClient = auth.adminClient;
      await requireAdmin(adminClient, auth.user.id);
    }

    const payload = (await req.json()) as NotificationPayload;
    if (!payload.user_id || !payload.title || !payload.body) {
      return errorResponse("user_id, title, and body are required", 400);
    }

    const { data: notification, error: insertErr } = await adminClient
      .from("notifications")
      .insert({
        user_id: payload.user_id,
        type: payload.type ?? "system",
        title: payload.title,
        body: payload.body,
        entity_type: payload.entity_type ?? null,
        entity_id: payload.entity_id ?? null,
      })
      .select()
      .single();

    if (insertErr) throw new Error(insertErr.message);

    let emailSent = false;
    let pushSentCount = 0;

    if (payload.send_email) {
      const { data: profile } = await adminClient
        .from("profiles")
        .select("email")
        .eq("id", payload.user_id)
        .single();
      if (profile?.email) {
        emailSent = await sendEmailIfConfigured(profile.email, payload.title, payload.body);
      }
    }

    if (payload.send_push) {
      const { data: tokenRows } = await adminClient
        .from("fcm_tokens")
        .select("token")
        .eq("user_id", payload.user_id);
      const tokens = (tokenRows ?? []).map((t) => t.token);
      pushSentCount = await sendFcmIfConfigured(tokens, payload.title, payload.body);
    }

    return jsonResponse({
      success: true,
      notification_id: notification.id,
      channels: {
        in_app: true,
        email: emailSent,
        push_sent: pushSentCount,
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unexpected error";
    const status = msg.startsWith("UNAUTHORIZED") ? 401 : msg.startsWith("FORBIDDEN") ? 403 : 400;
    return errorResponse(msg, status);
  }
});
