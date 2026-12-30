import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { LogIn, Mail } from "lucide-react";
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

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginValues) => {
    const { error } = await supabase.auth.signInWithPassword({
      email: values.email,
      password: values.password,
    });
    if (error) {
      toast({ variant: "error", title: "Login failed", description: error.message });
      return;
    }
    const redirectTo = (location.state as { from?: string } | null)?.from || "/dashboard";
    toast({ variant: "success", title: "Signed in to SafarSaathi" });
    navigate(redirectTo, { replace: true });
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
            : "Access your rides, bookings, and messages."}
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
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Email</label>
              <input type="email" {...register("email")} className="input-field mt-1" placeholder="you@example.com" />
              {errors.email && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.email.message}</p>}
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
              <input type="password" {...register("password")} className="input-field mt-1" placeholder="••••••••" />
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
