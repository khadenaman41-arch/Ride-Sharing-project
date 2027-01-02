import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AtSign, Eye, EyeOff, LogIn, Mail, Phone } from "lucide-react";
import { loginSchema } from "../../schemas";
import { moveAuthToSessionOnly, supabase, VISITED_KEY } from "../../lib/supabase";
import { useToast } from "../../app/providers/ToastProvider";

type LoginValues = z.infer<typeof loginSchema>;

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

async function callIdentifierLogin(body: Record<string, unknown>) {
  const res = await fetch(`${supabaseUrl}/functions/v1/identifier-login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: supabaseAnonKey ?? "",
    },
    body: JSON.stringify(body),
  });
  const payload = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, payload };
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  const [resetMode, setResetMode] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [sendingReset, setSendingReset] = useState(false);
  const [unconfirmedIdentifier, setUnconfirmedIdentifier] = useState<string | null>(null);
  const [resendingConfirm, setResendingConfirm] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginValues) => {
    setUnconfirmedIdentifier(null);
    const identifier = values.identifier.trim();

    try {
      const { ok, payload } = await callIdentifierLogin({
        action: "login",
        identifier,
        password: values.password,
      });

      if (!ok) {
        if (payload?.code === "email_not_confirmed") {
          setUnconfirmedIdentifier(identifier);
          toast({
            variant: "error",
            title: "Email not confirmed yet",
            description: "Check your inbox (or Spam folder) and click the verification link before logging in.",
          });
          return;
        }
        toast({
          variant: "error",
          title: "Login failed",
          description: payload?.error || "Invalid User ID, email, mobile number, or password.",
        });
        return;
      }

      if (!payload?.session?.access_token || !payload?.session?.refresh_token) {
        toast({ variant: "error", title: "Login failed", description: "Missing session tokens." });
        return;
      }

      const { error: sessionErr } = await supabase.auth.setSession({
        access_token: payload.session.access_token,
        refresh_token: payload.session.refresh_token,
      });
      if (sessionErr) {
        toast({ variant: "error", title: "Login failed", description: sessionErr.message });
        return;
      }

      try {
        window.localStorage.setItem(VISITED_KEY, "1");
      } catch {
        // ignore
      }

      // Check if this user is Main Admin — Admin MUST go strictly to /admin
      // and stay in sessionStorage-only mode (re-enter ID/pass on every fresh open)
      const userId = payload?.user?.id as string | undefined;
      let isAdminUser = false;
      if (userId) {
        const { data: adminRow } = await supabase
          .from("admin_roles")
          .select("role")
          .eq("user_id", userId)
          .maybeSingle();
        if (adminRow?.role) {
          isAdminUser = true;
          moveAuthToSessionOnly();
        }
      }

      if (isAdminUser) {
        toast({ variant: "success", title: "Welcome to SafarSaathi Admin" });
        navigate("/admin", { replace: true });
        return;
      }

      const redirectTo = (location.state as { from?: string } | null)?.from || "/";
      toast({ variant: "success", title: "Signed in to SafarSaathi" });
      navigate(redirectTo, { replace: true });
    } catch (err) {
      toast({
        variant: "error",
        title: "Login failed",
        description: err instanceof Error ? err.message : "Network error. Please try again.",
      });
    }
  };

  const handleResendConfirmation = async () => {
    if (!unconfirmedIdentifier) return;
    setResendingConfirm(true);
    try {
      const { ok, payload } = await callIdentifierLogin({
        action: "resend_confirmation",
        identifier: unconfirmedIdentifier,
        redirect_to: `${window.location.origin}/dashboard`,
      });
      if (!ok) {
        toast({ variant: "error", title: "Resend failed", description: payload?.error || "Please try again." });
      } else {
        toast({
          variant: "success",
          title: "Confirmation email sent",
          description: payload?.message || "Check your registered email inbox (including Spam/Promotions).",
        });
      }
    } catch (err) {
      toast({
        variant: "error",
        title: "Resend failed",
        description: err instanceof Error ? err.message : "Network error. Please try again.",
      });
    } finally {
      setResendingConfirm(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingReset(true);
    const { error } = await supabase.auth.resetPasswordForEmail(resetEmail, {
      redirectTo: `${window.location.origin}/dashboard/profile`,
    });
    setSendingReset(false);
    if (error) {
      toast({ variant: "error", title: "Reset failed", description: error.message });
    } else {
      toast({ variant: "success", title: "Reset email sent", description: "Check your inbox." });
      setResetMode(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="card p-8">
        <h1 className="text-2xl font-medium text-slate-900 dark:text-slate-100">
          {resetMode ? "Reset password" : "Log in to SafarSaathi"}
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
          {resetMode
            ? "Enter your registered email to receive a password reset link."
            : "Sign in with your User ID, email address, or mobile number."}
        </p>

        {resetMode ? (
          <form onSubmit={handlePasswordReset} className="mt-6 space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Email</label>
              <input
                type="email"
                required
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                className="input-field mt-1"
                placeholder="you@example.com"
              />
            </div>
            <button type="submit" disabled={sendingReset} className="btn-primary w-full">
              <Mail className="h-4 w-4 stroke-[1.5]" />
              {sendingReset ? "Sending" : "Send reset link"}
            </button>
            <button
              type="button"
              onClick={() => setResetMode(false)}
              className="btn-outline w-full"
            >
              Back to log in
            </button>
          </form>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                User ID, Email, or Mobile Number
              </label>
              <input
                type="text"
                autoComplete="username"
                {...register("identifier")}
                className="input-field mt-1"
                placeholder="e.g. aarav.sharma, you@example.com, or 9876543210"
              />
              <div className="mt-2 flex flex-wrap gap-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 dark:bg-slate-800">
                  <AtSign className="h-3 w-3 text-navy-600 dark:text-navy-300" /> User ID
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 dark:bg-slate-800">
                  <Mail className="h-3 w-3 text-emerald-600 dark:text-emerald-400" /> Email
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 dark:bg-slate-800">
                  <Phone className="h-3 w-3 text-accent-600 dark:text-accent-400" /> Mobile Number
                </span>
              </div>
              {errors.identifier && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.identifier.message}</p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Password</label>
                <button
                  type="button"
                  onClick={() => setResetMode(true)}
                  className="text-xs font-medium text-navy-700 hover:underline dark:text-navy-300"
                >
                  Forgot password
                </button>
              </div>
              <div className="relative mt-1">
                <input
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  {...register("password")}
                  className="input-field pr-10"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4 stroke-[1.5]" />
                  ) : (
                    <Eye className="h-4 w-4 stroke-[1.5]" />
                  )}
                </button>
              </div>
              {errors.password && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.password.message}</p>}
            </div>

            <button type="submit" disabled={isSubmitting} className="btn-primary w-full py-2.5">
              <LogIn className="h-4 w-4 stroke-[1.5]" />
              {isSubmitting ? "Signing in" : "Log in"}
            </button>

            {unconfirmedIdentifier && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-200">
                <p className="font-medium">
                  The email linked to <strong>{unconfirmedIdentifier}</strong> hasn&apos;t been confirmed yet.
                </p>
                <button
                  type="button"
                  disabled={resendingConfirm}
                  onClick={handleResendConfirmation}
                  className="mt-2 font-semibold text-navy-700 underline hover:text-navy-900 disabled:opacity-60 dark:text-navy-300 dark:hover:text-navy-200"
                >
                  {resendingConfirm ? "Sending link..." : "Resend confirmation email"}
                </button>
              </div>
            )}
          </form>
        )}

        <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400">
          New to SafarSaathi?{" "}
          <Link to="/signup" className="font-medium text-emerald-700 hover:underline dark:text-emerald-400">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
