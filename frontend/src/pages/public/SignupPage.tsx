import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CheckCircle2, Eye, EyeOff, UserPlus } from "lucide-react";
import { signupSchema } from "../../schemas";
import { supabase, VISITED_KEY } from "../../lib/supabase";
import { useToast } from "../../app/providers/ToastProvider";

type SignupValues = z.infer<typeof signupSchema>;

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export function SignupPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignupValues>({
    resolver: zodResolver(signupSchema),
  });

  const onSubmit = async (values: SignupValues) => {
    try {
      const res = await fetch(`${supabaseUrl}/functions/v1/register-user`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: supabaseAnonKey ?? "",
        },
        body: JSON.stringify({
          full_name: values.full_name,
          username: values.username.toLowerCase(),
          email: values.email,
          city: values.city,
          phone: values.phone,
          password: values.password,
        }),
      });

      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({
          variant: "error",
          title: "Signup failed",
          description: payload?.error || "Could not create account. Please try again.",
        });
        return;
      }

      if (payload?.session?.access_token && payload?.session?.refresh_token) {
        const { error: sessionErr } = await supabase.auth.setSession({
          access_token: payload.session.access_token,
          refresh_token: payload.session.refresh_token,
        });
        if (!sessionErr) {
          try {
            window.localStorage.setItem(VISITED_KEY, "1");
          } catch {
            // ignore
          }
          toast({ variant: "success", title: "Account created & signed in!" });
          navigate("/", { replace: true });
          return;
        }
      }

      toast({ variant: "success", title: "Account created!", description: "You can now log in." });
      setRegisteredEmail(values.email);
    } catch (err) {
      toast({
        variant: "error",
        title: "Signup failed",
        description: err instanceof Error ? err.message : "Network error. Please try again.",
      });
    }
  };

  if (registeredEmail) {
    return (
      <div className="mx-auto max-w-md px-4 py-14">
        <div className="card p-8 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 stroke-[1.5] text-emerald-700 dark:text-emerald-400" />
          <h1 className="mt-4 text-2xl font-medium text-slate-900 dark:text-slate-100">Verify your email</h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            We sent a verification link to <strong>{registeredEmail}</strong>. Confirm your email to
            activate your SafarSaathi account.
          </p>
          <Link to="/login" className="btn-primary mt-6 w-full">
            Go to log in
          </Link>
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

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Full name</label>
              <input {...register("full_name")} className="input-field mt-1" placeholder="Aarav Sharma" />
              {errors.full_name && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.full_name.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">User ID (Username)</label>
              <input
                {...register("username")}
                className="input-field mt-1"
                placeholder="aarav.sharma"
                autoCapitalize="none"
              />
              {errors.username ? (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.username.message}</p>
              ) : (
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  Use this ID, email, or mobile number to log in.
                </p>
              )}
            </div>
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
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Confirm password</label>
              <div className="relative mt-1">
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  {...register("confirmPassword")}
                  className="input-field pr-10"
                  placeholder="Re-enter password"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
                >
                  {showConfirmPassword ? (
                    <EyeOff className="h-4 w-4 stroke-[1.5]" />
                  ) : (
                    <Eye className="h-4 w-4 stroke-[1.5]" />
                  )}
                </button>
              </div>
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
