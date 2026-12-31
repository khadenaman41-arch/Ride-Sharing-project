import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AlertCircle, Eye, EyeOff, LogIn, Mail, RefreshCw } from "lucide-react";
import { loginSchema } from "../../schemas";
import { supabase } from "../../lib/supabase";
import { useToast } from "../../app/providers/ToastProvider";

type LoginValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  const [resetMode, setResetMode] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [sendingReset, setSendingReset] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [needsConfirmationEmail, setNeedsConfirmationEmail] = useState<string | null>(null);
  const [resendingConfirm, setResendingConfirm] = useState(false);

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginValues) => {
    setAuthError(null);
    setNeedsConfirmationEmail(null);

    const { error } = await supabase.auth.signInWithPassword({
      email: values.email.trim(),
      password: values.password,
    });

    if (error) {
      const msg = error.message || "Unable to sign in";
      const lower = msg.toLowerCase();
      if (lower.includes("email not confirmed") || error.code === "email_not_confirmed") {
        setNeedsConfirmationEmail(values.email.trim());
        setAuthError(
          "Your email address is not verified yet. Open the confirmation link in your inbox (or Spam), or resend it below.",
        );
      } else if (lower.includes("invalid login credentials")) {
        setAuthError("Incorrect email or password. Double-check your credentials or use Forgot password.");
      } else if (lower.includes("rate limit") || error.status === 429) {
        setAuthError("Too many requests right now. Please wait a minute and try again.");
      } else {
        setAuthError(msg);
      }
      toast({ variant: "error", title: "Login failed", description: msg });
      return;
    }

    const redirectTo = (location.state as { from?: string } | null)?.from || "/dashboard";
    toast({ variant: "success", title: "Signed in to SafarSaathi" });
    navigate(redirectTo, { replace: true });
  };

  const handleResendConfirmation = async () => {
    const email = needsConfirmationEmail || getValues("email")?.trim();
    if (!email) return;
    setResendingConfirm(true);
    const { error } = await supabase.auth.resend({
      type: "signup",
      email,
      options: {
        emailRedirectTo: `${window.location.origin}/dashboard`,
      },
    });
    setResendingConfirm(false);
    if (error) {
      const isRateLimit = error.status === 429 || error.message.toLowerCase().includes("rate limit");
      const friendly = isRateLimit
        ? "Supabase built-in email limit reached (max ~2–4 emails/hour without custom SMTP). Wait a bit or disable Confirm Email / add Custom SMTP in Supabase Auth settings."
        : error.message;
      setAuthError(friendly);
      toast({ variant: "error", title: "Could not resend email", description: friendly });
    } else {
      toast({
        variant: "success",
        title: "Verification email sent",
        description: `Check ${email} (including Spam) and click the link to activate login.`,
      });
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setSendingReset(true);
    const { error } = await supabase.auth.resetPasswordForEmail(resetEmail.trim(), {
      redirectTo: `${window.location.origin}/dashboard/profile`,
    });
    setSendingReset(false);
    if (error) {
      setAuthError(error.message);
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
            : "Access your rides, bookings, and messages."}
        </p>

        {authError && (
          <div className="mt-5 rounded-xl border border-red-200 bg-red-50/80 p-3.5 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200">
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
              <div className="space-y-2">
                <p className="leading-relaxed">{authError}</p>
                {needsConfirmationEmail && (
                  <button
                    type="button"
                    disabled={resendingConfirm}
                    onClick={handleResendConfirmation}
                    className="inline-flex items-center gap-1.5 rounded-[8px] border border-red-300 bg-white px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50 dark:border-red-800 dark:bg-slate-900 dark:text-red-300 dark:hover:bg-red-950"
                  >
                    <RefreshCw className="h-3.5 w-3.5 stroke-[1.5]" />
                    {resendingConfirm ? "Sending..." : "Resend verification email"}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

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
              onClick={() => {
                setResetMode(false);
                setAuthError(null);
              }}
              className="btn-outline w-full"
            >
              Back to log in
            </button>
          </form>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Email</label>
              <input type="email" {...register("email")} className="input-field mt-1" placeholder="you@example.com" />
              {errors.email && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.email.message}</p>}
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Password</label>
                <button
                  type="button"
                  onClick={() => {
                    setResetMode(true);
                    setAuthError(null);
                    setNeedsConfirmationEmail(null);
                  }}
                  className="text-xs font-medium text-navy-700 hover:underline dark:text-navy-300"
                >
                  Forgot password
                </button>
              </div>
              <div className="relative mt-1">
                <input
                  type={showPassword ? "text" : "password"}
                  {...register("password")}
                  className="input-field pr-10"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4 stroke-[1.5]" /> : <Eye className="h-4 w-4 stroke-[1.5]" />}
                </button>
              </div>
              {errors.password && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.password.message}</p>}
            </div>

            <button type="submit" disabled={isSubmitting} className="btn-primary w-full py-2.5">
              <LogIn className="h-4 w-4 stroke-[1.5]" />
              {isSubmitting ? "Signing in" : "Log in"}
            </button>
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
