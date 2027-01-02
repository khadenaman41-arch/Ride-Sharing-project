import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { corsHeaders, errorResponse, jsonResponse } from "../_shared/cors.ts";
import { getAuthenticatedUser } from "../_shared/supabaseAdmin.ts";
import { checkRateLimit, generateNumericOtp, sha256Hex } from "../_shared/rateLimiter.ts";

interface OtpRequestBody {
  action: "send" | "verify";
  phone: string;
  otp?: string;
}

function normalizeIndianPhone(raw: string): string {
  const cleaned = raw.replace(/[\s\-()]/g, "");
  if (/^\+91[6-9]\d{9}$/.test(cleaned)) return cleaned;
  if (/^91[6-9]\d{9}$/.test(cleaned)) return `+${cleaned}`;
  if (/^[6-9]\d{9}$/.test(cleaned)) return `+91${cleaned}`;
  if (/^\+\d{10,15}$/.test(cleaned)) return cleaned;
  throw new Error("Invalid mobile number format. Use a valid 10-digit Indian number or E.164 format.");
}

async function dispatchSms(phone: string, otp: string): Promise<{ provider: string; delivered: boolean }> {
  const provider = (Deno.env.get("SMS_PROVIDER") ?? "mock").toLowerCase();

  if (provider === "twilio") {
    const sid = Deno.env.get("TWILIO_ACCOUNT_SID");
    const token = Deno.env.get("TWILIO_AUTH_TOKEN");
    const from = Deno.env.get("TWILIO_FROM_NUMBER");
    if (!sid || !token || !from) throw new Error("Twilio credentials are incomplete");

    const body = new URLSearchParams({
      To: phone,
      From: from,
      Body: `Your SafarSaathi verification OTP is ${otp}. Valid for 10 minutes.`,
    });
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${btoa(`${sid}:${token}`)}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
    });
    if (!res.ok) throw new Error(`Twilio SMS failed (${res.status})`);
    return { provider: "twilio", delivered: true };
  }

  if (provider === "msg91") {
    const authKey = Deno.env.get("MSG91_AUTH_KEY");
    const templateId = Deno.env.get("MSG91_TEMPLATE_ID");
    if (!authKey || !templateId) throw new Error("MSG91 credentials are incomplete");

    const res = await fetch("https://control.msg91.com/api/v5/otp", {
      method: "POST",
      headers: { authkey: authKey, "Content-Type": "application/json" },
      body: JSON.stringify({ template_id: templateId, mobile: phone.replace("+", ""), otp }),
    });
    if (!res.ok) throw new Error(`MSG91 SMS failed (${res.status})`);
    return { provider: "msg91", delivered: true };
  }

  // Mock provider for local development when SMS gateway is not yet configured
  console.log(`[SafarSaathi Mock SMS] OTP generated for ${phone}`);
  return { provider: "mock", delivered: false };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { user, adminClient } = await getAuthenticatedUser(req);
    const payload = (await req.json()) as OtpRequestBody;

    const phone = normalizeIndianPhone(payload.phone ?? "");

    if (payload.action === "send") {
      if (!checkRateLimit(`otp-send:${user.id}`, 3, 10 * 60 * 1000)) {
        return errorResponse("Too many OTP requests. Please wait 10 minutes.", 429);
      }

      // DB-backed cooldown check (at least 45s between sends)
      const { data: recentOtp } = await adminClient
        .from("phone_verification_otps")
        .select("created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (recentOtp && Date.now() - new Date(recentOtp.created_at).getTime() < 45_000) {
        return errorResponse("Please wait 45 seconds before requesting another OTP.", 429);
      }

      const otp = generateNumericOtp(6);
      const otpHash = await sha256Hex(`${otp}:${user.id}:${phone}`);
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

      const { error: insertErr } = await adminClient.from("phone_verification_otps").insert({
        user_id: user.id,
        phone,
        otp_hash: otpHash,
        expires_at: expiresAt,
      });

      if (insertErr) throw new Error(insertErr.message);

      const smsResult = await dispatchSms(phone, otp);
      return jsonResponse({
        success: true,
        phone,
        provider: smsResult.provider,
        expires_at: expiresAt,
        ...(smsResult.provider === "mock" ? { demo_otp: otp } : {}),
        message: smsResult.delivered
          ? "Verification OTP sent to your mobile number."
          : "SMS gateway is not configured yet (Test Mode) — use the OTP shown below to verify your number.",
      });
    }

    if (payload.action === "verify") {
      if (!payload.otp || !/^\d{6}$/.test(payload.otp.trim())) {
        return errorResponse("Please enter a valid 6-digit OTP.", 400);
      }

      const { data: otpRecord, error: fetchErr } = await adminClient
        .from("phone_verification_otps")
        .select("*")
        .eq("user_id", user.id)
        .eq("phone", phone)
        .is("consumed_at", null)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (fetchErr || !otpRecord) {
        return errorResponse("No active OTP found for this phone number.", 404);
      }

      if (new Date(otpRecord.expires_at).getTime() < Date.now()) {
        return errorResponse("OTP has expired. Request a new one.", 400);
      }

      if (otpRecord.attempts >= 5) {
        return errorResponse("Maximum OTP verification attempts exceeded. Request a new OTP.", 429);
      }

      const candidateHash = await sha256Hex(`${payload.otp.trim()}:${user.id}:${phone}`);
      if (candidateHash !== otpRecord.otp_hash) {
        await adminClient
          .from("phone_verification_otps")
          .update({ attempts: otpRecord.attempts + 1 })
          .eq("id", otpRecord.id);
        return errorResponse("Invalid OTP code.", 400);
      }

      await adminClient
        .from("phone_verification_otps")
        .update({ consumed_at: new Date().toISOString() })
        .eq("id", otpRecord.id);

      const { error: profileErr } = await adminClient
        .from("profiles")
        .update({ phone, phone_verified: true })
        .eq("id", user.id);

      if (profileErr) throw new Error(profileErr.message);

      return jsonResponse({ success: true, phone_verified: true, phone });
    }

    return errorResponse("Invalid action. Expected 'send' or 'verify'.", 400);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unexpected error";
    const status = msg.startsWith("UNAUTHORIZED") ? 401 : 400;
    return errorResponse(msg, status);
  }
});
