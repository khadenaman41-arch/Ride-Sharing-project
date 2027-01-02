import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { corsHeaders, errorResponse, jsonResponse } from "../_shared/cors.ts";
import { getAdminClient } from "../_shared/supabaseAdmin.ts";
import { checkRateLimit } from "../_shared/rateLimiter.ts";

interface RegisterUserBody {
  full_name: string;
  username: string;
  email: string;
  phone: string;
  city: string;
  password: string;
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

function normalizePhoneDigits(raw: string): string | null {
  const cleaned = raw.replace(/[\s\-()]/g, "");
  if (/^\+91[6-9]\d{9}$/.test(cleaned)) return cleaned.slice(3);
  if (/^91[6-9]\d{9}$/.test(cleaned)) return cleaned.slice(2);
  if (/^[6-9]\d{9}$/.test(cleaned)) return cleaned;
  return null;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return errorResponse("Method not allowed", 405);
  }

  try {
    const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    if (!checkRateLimit(`register:${clientIp}`, 10, 10 * 60 * 1000)) {
      return errorResponse("Too many signup attempts. Please wait a few minutes and try again.", 429);
    }

    const body = (await req.json()) as RegisterUserBody;
    const fullName = (body.full_name ?? "").trim();
    const username = (body.username ?? "").trim().replace(/^@/, "").toLowerCase();
    const email = (body.email ?? "").trim().toLowerCase();
    const city = (body.city ?? "").trim();
    const password = body.password ?? "";
    const phoneDigits = normalizePhoneDigits(body.phone ?? "");

    if (fullName.length < 2) {
      return errorResponse("Full name must be at least 2 characters.", 400);
    }
    if (!/^[a-z0-9._-]{3,30}$/.test(username)) {
      return errorResponse("User ID must be 3–30 chars (lowercase letters, numbers, ., _, -).", 400);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return errorResponse("Enter a valid email address.", 400);
    }
    if (city.length < 2) {
      return errorResponse("Enter your city.", 400);
    }
    if (!phoneDigits) {
      return errorResponse("Enter a valid 10-digit Indian mobile number.", 400);
    }
    if (password.length < 8) {
      return errorResponse("Password must be at least 8 characters.", 400);
    }

    const normalizedPhone = `+91${phoneDigits}`;
    const adminClient = getAdminClient();

    // Check duplicate email, username, and phone BEFORE creating auth user
    const [{ data: existingEmail }, { data: existingUsername }, { data: existingPhone }] =
      await Promise.all([
        adminClient.from("profiles").select("id").ilike("email", email).limit(1).maybeSingle(),
        adminClient.from("profiles").select("id").ilike("username", username).limit(1).maybeSingle(),
        adminClient
          .from("profiles")
          .select("id")
          .or(`phone.eq.${phoneDigits},phone.eq.+91${phoneDigits},phone.eq.91${phoneDigits}`)
          .limit(1)
          .maybeSingle(),
      ]);

    if (existingEmail) {
      return errorResponse("An account with this email already exists. Please log in instead.", 409);
    }
    if (existingUsername) {
      return errorResponse("That User ID is already taken. Please choose another one.", 409);
    }
    if (existingPhone) {
      return errorResponse("This mobile number is already registered with another account.", 409);
    }

    // Create user with email_confirm: true to bypass Supabase default SMTP 2-3/hr rate limit
    const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: fullName,
        username,
        city,
        phone: normalizedPhone,
      },
    });

    if (createErr || !created?.user) {
      const msg = (createErr?.message ?? "").toLowerCase();
      if (msg.includes("already") || msg.includes("exists")) {
        return errorResponse("An account with this email already exists. Please log in instead.", 409);
      }
      console.error("[register-user] createUser error:", createErr?.message);
      return errorResponse(createErr?.message || "Could not create account.", 400);
    }

    // Sign the newly created user in immediately and return session tokens
    const anonClient = getAnonClient();
    const { data: signInData, error: signInErr } = await anonClient.auth.signInWithPassword({
      email,
      password,
    });

    if (signInErr || !signInData?.session) {
      return jsonResponse({
        success: true,
        user: created.user,
        session: null,
        message: "Account created! Please log in with your credentials.",
      });
    }

    return jsonResponse({
      success: true,
      user: signInData.user,
      session: signInData.session,
    });
  } catch (err) {
    console.error("[register-user] error:", err);
    return errorResponse("Unable to create account right now. Please try again.", 500);
  }
});
