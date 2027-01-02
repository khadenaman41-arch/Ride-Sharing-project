import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { corsHeaders, errorResponse, jsonResponse } from "../_shared/cors.ts";
import { getAdminClient } from "../_shared/supabaseAdmin.ts";
import { checkRateLimit } from "../_shared/rateLimiter.ts";

interface IdentifierLoginBody {
  action?: "login" | "resend_confirmation";
  identifier: string;
  password?: string;
  redirect_to?: string;
}

function getAnonClient() {
  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!url || !anonKey) {
    throw new Error("Missing SUPABASE_URL or SUPABASE_ANON_KEY");
  }
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function extractIndianPhoneDigits(raw: string): string | null {
  const cleaned = raw.replace(/[\s\-()]/g, "");
  if (/^\+91[6-9]\d{9}$/.test(cleaned)) return cleaned.slice(3);
  if (/^91[6-9]\d{9}$/.test(cleaned)) return cleaned.slice(2);
  if (/^[6-9]\d{9}$/.test(cleaned)) return cleaned;
  return null;
}

async function resolveEmailFromIdentifier(rawIdentifier: string): Promise<string | null> {
  const identifier = rawIdentifier.trim();
  if (!identifier) return null;

  // 1. Direct email (require text before "@" and a dot after it so "@username" is treated as User ID)
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier)) {
    return identifier.toLowerCase();
  }

  const adminClient = getAdminClient();

  // 2. 10-digit Indian mobile number (matches "+919876543210", "919876543210", "9876543210")
  const phoneDigits = extractIndianPhoneDigits(identifier);
  if (phoneDigits) {
    const { data } = await adminClient
      .from("profiles")
      .select("email, phone")
      .or(`phone.eq.${phoneDigits},phone.eq.+91${phoneDigits},phone.eq.91${phoneDigits}`)
      .limit(1)
      .maybeSingle();
    if (data?.email) return data.email.toLowerCase();

    // Fallback for formatted stored numbers like "+91 98765 43210"
    const { data: fuzzyRows } = await adminClient
      .from("profiles")
      .select("email, phone")
      .not("phone", "is", null)
      .limit(500);
    const matched = (fuzzyRows ?? []).find(
      (row) => row.phone && row.phone.replace(/\D/g, "").slice(-10) === phoneDigits,
    );
    return matched?.email ? matched.email.toLowerCase() : null;
  }

  // 3. Username / User ID (case-insensitive, optional leading "@")
  const cleanUsername = identifier.replace(/^@/, "").toLowerCase();
  if (!/^[a-z0-9._-]{3,30}$/.test(cleanUsername)) {
    return null;
  }

  const { data: userRow } = await adminClient
    .from("profiles")
    .select("email")
    .ilike("username", cleanUsername)
    .limit(1)
    .maybeSingle();

  return userRow?.email ? userRow.email.toLowerCase() : null;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return errorResponse("Method not allowed", 405);
  }

  try {
    const body = (await req.json()) as IdentifierLoginBody;
    const rawIdentifier = (body.identifier ?? "").trim();
    const action = body.action ?? "login";

    if (!rawIdentifier || rawIdentifier.length < 3) {
      return errorResponse("Enter your User ID, email, or mobile number.", 400);
    }

    const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    if (!checkRateLimit(`id-login:${clientIp}:${rawIdentifier.toLowerCase()}`, 10, 5 * 60 * 1000)) {
      return errorResponse("Too many attempts. Please wait a few minutes and try again.", 429);
    }

    const resolvedEmail = await resolveEmailFromIdentifier(rawIdentifier);
    const anonClient = getAnonClient();

    if (action === "resend_confirmation") {
      if (resolvedEmail) {
        const { error: resendErr } = await anonClient.auth.resend({
          type: "signup",
          email: resolvedEmail,
          options: body.redirect_to ? { emailRedirectTo: body.redirect_to } : undefined,
        });
        if (resendErr) {
          const msg = resendErr.message.toLowerCase();
          if (msg.includes("rate limit") || resendErr.status === 429) {
            return errorResponse(
              "Supabase email rate limit reached (max ~2–3 emails/hour on default SMTP). Please wait a while, check Inbox/Spam for the latest link, or configure Custom SMTP in Supabase Dashboard.",
              429,
            );
          }
          console.error("[identifier-login] resend error:", resendErr.message);
        }
      }
      // Always return a generic message so account emails are never leaked
      return jsonResponse({
        success: true,
        message: "If an unconfirmed account matches that User ID, email, or mobile number, a verification link has been sent. Please check Inbox and Spam/Promotions (note: it is a link, not a code).",
      });
    }

    if (!body.password || body.password.length < 6) {
      return errorResponse("Enter your password.", 400);
    }

    if (!resolvedEmail) {
      return errorResponse("Invalid User ID, email, mobile number, or password.", 401);
    }

    const { data, error } = await anonClient.auth.signInWithPassword({
      email: resolvedEmail,
      password: body.password,
    });

    if (error) {
      const msg = error.message.toLowerCase();
      if (msg.includes("email not confirmed")) {
        return jsonResponse(
          {
            error: "Email not confirmed yet. Please check your inbox and verify your email first.",
            code: "email_not_confirmed",
          },
          400,
        );
      }
      return errorResponse("Invalid User ID, email, mobile number, or password.", 401);
    }

    return jsonResponse({
      session: data.session,
      user: data.user,
    });
  } catch (err) {
    console.error("[identifier-login] error:", err);
    return errorResponse("Unable to process login request. Please try again.", 500);
  }
});
