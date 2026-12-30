import { useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CheckCircle2, UserPlus } from "lucide-react";
import { signupSchema } from "../../schemas";
import { supabase } from "../../lib/supabase";
import { useToast } from "../../app/providers/ToastProvider";

type SignupValues = z.infer<typeof signupSchema>;

export function SignupPage() {
  const { toast } = useToast();
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignupValues>({
    resolver: zodResolver(signupSchema),
  });

  const onSubmit = async (values: SignupValues) => {
    const { data, error } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
      options: {
        emailRedirectTo: `${window.location.origin}/dashboard`,
        data: {
          full_name: values.full_name,
          city: values.city,
          phone: values.phone,
        },
      },
    });

    if (error) {
      toast({ variant: "error", title: "Signup failed", description: error.message });
      return;
    }

    if (data.session) {
      toast({ variant: "success", title: "Account created!" });
      window.location.href = "/dashboard";
      return;
    }

    setRegisteredEmail(values.email);
  };

  if (registeredEmail) {
    return (
      <div className="mx-auto max-w-md px-4 py-14">
        <div className="card p-8 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
          <h1 className="mt-4 text-2xl font-bold text-navy-800">Verify Your Email</h1>
          <p className="mt-2 text-sm text-slate-600">
            We sent a verification link to <strong>{registeredEmail}</strong>. Confirm your email to
            activate your SafarSaathi account.
          </p>
          <Link to="/login" className="btn-primary mt-6 w-full">
            Go to Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-12">
      <div className="card p-8">
        <h1 className="text-2xl font-bold text-navy-800">Join SafarSaathi</h1>
        <p className="mt-1 text-sm text-slate-600">
          Create one account to book rides or verify your bike/car to offer rides.
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700">Full Name</label>
            <input {...register("full_name")} className="input-field mt-1" placeholder="Aarav Sharma" />
            {errors.full_name && <p className="mt-1 text-xs text-red-600">{errors.full_name.message}</p>}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700">City</label>
              <input {...register("city")} className="input-field mt-1" placeholder="Indore" />
              {errors.city && <p className="mt-1 text-xs text-red-600">{errors.city.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">Mobile Number</label>
              <input {...register("phone")} className="input-field mt-1" placeholder="9876543210" />
              {errors.phone && <p className="mt-1 text-xs text-red-600">{errors.phone.message}</p>}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Email</label>
            <input type="email" {...register("email")} className="input-field mt-1" placeholder="you@example.com" />
            {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700">Password</label>
              <input type="password" {...register("password")} className="input-field mt-1" placeholder="Min 8 chars" />
              {errors.password && <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">Confirm Password</label>
              <input type="password" {...register("confirmPassword")} className="input-field mt-1" placeholder="Re-enter password" />
              {errors.confirmPassword && <p className="mt-1 text-xs text-red-600">{errors.confirmPassword.message}</p>}
            </div>
          </div>

          <button type="submit" disabled={isSubmitting} className="btn-secondary w-full py-3">
            <UserPlus className="h-4 w-4" />
            {isSubmitting ? "Creating account..." : "Create Account"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          Already have an account?{" "}
          <Link to="/login" className="font-semibold text-navy-700 hover:underline">
            Login
          </Link>
        </p>
      </div>
    </div>
  );
}
