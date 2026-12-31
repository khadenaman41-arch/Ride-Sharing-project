import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AlertCircle, CheckCircle2, Eye, EyeOff, RefreshCw, UserPlus } from "lucide-react";
import { signupSchema } from "../../schemas";
import { supabase } from "../../lib/supabase";
import { useToast } from "../../app/providers/ToastProvider";

type SignupValues = z.infer<typeof signupSchema>;

export function SignupPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);
  const [signupError, setSignupError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [resending, setResending] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignupValues>({
    resolver: zodResolver(signupSchema),
  });

  const onSubmit = async (values: SignupValues) => {
    setSignupError(null);
    const cleanEmail = values.email.trim();

    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password: values.password,
      options: {
        emailRedirectTo: `${window.location.origin}/dashboard`,
        data: {
          full_name: values.full_name.trim(),
          city: values.city.trim(),
          phone: values.phone.trim(),
        },
      },
    });

    if (error) {
      const msg = error.message || "Unable to create account";
      const lower = msg.toLowerCase();
      let friendly = msg;
      if (error.status === 429 || lower.includes("rate limit")) {
        friendly =
          "Signup confirmation email limit reached on Supabase's default mailer (max ~2–4 emails/hour across the project). Wait a while, or in Supabase Dashboard -> Authentication -> Providers -> Email either configure Custom SMTP or turn off 'Confirm email' for instant signup.";
      } else if (lower.includes("already registered")) {
        friendly = "An account with this email already exists. Please log in or reset your password.";
      }
      setSignupError(friendly);
      toast({ variant: "error", title: "Signup failed", description: msg });
      return;
    }

    // When "Confirm email" is ON, Supabase returns empty identities[] for an existing email without sending mail
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      const dupMsg = "This email is already registered. Please log in (or resend verification on the login page).";
      setSignupError(dupMsg);
      toast({ variant: "info", title: "Account already exists", description: dupMsg });
      return;
    }

    if (data.session) {
      toast({ variant: "success", title: "Account created" });
      navigate("/dashboard", { replace: true });
      return;
    }

    setRegisteredEmail(cleanEmail);
  };

  const handleResend = async () => {
    if (!registeredEmail) return;
    setResending(true);
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: registeredEmail,
      options: {
        emailRedirectTo: `${window.location.origin}/dashboard`,
      },
    });
    setResending(false);
    if (error) {
      toast({ variant: "error", title: "Resend failed", description: error.message });
    } else {
      toast({ variant: "success", title: "Verification link resent", description: "Check Inbox and Spam." });
    }
  };

  if (registeredEmail) {
    return (
      <div className="mx-auto max-w-md px-4 py-14">
        <div className="card p-8 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 stroke-[1.5] text-emerald-700 dark:text-emerald-400" />
          <h1 className="mt-4 text-2xl font-medium text-slate-900 dark:text-slate-100">Verify your email</h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            We sent a verification link to <strong>{registeredEmail}</strong>. Confirm your email
            (check Inbox &amp; Spam) before logging in to activate your SafarSaathi account.
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <Link to="/login" className="btn-primary w-full">
              Go to log in
            </Link>
            <button type="button" disabled={resending} onClick={handleResend} className="btn-outline w-full">
              <RefreshCw className="h-4 w-4 stroke-[1.5]" />
              {resending ? "Resending..." : "Resend verification email"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-12">
      <div className="card p-8">
        <h1 className="text-2xl font-medium text-slate-900 dark:text-slate-100">Join SafarSaathi</h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
          Create one account to book rides or verify your bike or car to offer rides in Indore.
        </p>

        {signupError && (
          <div className="mt-5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50/80 p-3.5 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
            <p className="leading-relaxed">{signupError}</p>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Full name</label>
            <input {...register("full_name")} className="input-field mt-1" placeholder="Aarav Sharma" />
            {errors.full_name && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.full_name.message}</p>}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">City</label>
              <input {...register("city")} className="input-field mt-1" placeholder="Indore" />
              {errors.city && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.city.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Mobile number</label>
              <input {...register("phone")} className="input-field mt-1 tabular" placeholder="9876543210" />
              {errors.phone && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.phone.message}</p>}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Email</label>
            <input type="email" {...register("email")} className="input-field mt-1" placeholder="you@example.com" />
            {errors.email && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.email.message}</p>}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Password</label>
              <div className="relative mt-1">
                <input
                  type={showPassword ? "text" : "password"}
                  {...register("password")}
                  className="input-field pr-10"
                  placeholder="Min 8 characters"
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
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Confirm password</label>
              <input
                type={showPassword ? "text" : "password"}
                {...register("confirmPassword")}
                className="input-field mt-1"
                placeholder="Re-enter password"
              />
              {errors.confirmPassword && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.confirmPassword.message}</p>}
            </div>
          </div>

          <button type="submit" disabled={isSubmitting} className="btn-primary w-full py-2.5">
            <UserPlus className="h-4 w-4 stroke-[1.5]" />
            {isSubmitting ? "Creating account" : "Create account"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400">
          Already have an account?{" "}
          <Link to="/login" className="font-medium text-navy-700 hover:underline dark:text-navy-300">
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}
