import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { CheckCircle2, Phone, Plus, ShieldCheck, Trash2, Upload } from "lucide-react";
import { useAuth } from "../../app/providers/AuthProvider";
import { useToast } from "../../app/providers/ToastProvider";
import { emergencyContactSchema, profileSchema } from "../../schemas";
import { supabase } from "../../lib/supabase";
import { getEmergencyContacts, invokeEdgeFunction, uploadStorageFile } from "../../services/api";
import { StatusPill } from "../../components/shared/StatusUI";
import { getErrorMessage } from "../../lib/utils";

type ProfileFormValues = z.infer<typeof profileSchema>;
type ContactFormValues = z.infer<typeof emergencyContactSchema>;

export function ProfilePage() {
  const { user, profile, refreshProfile } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();

  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [otpLoading, setOtpLoading] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
  });

  const contactForm = useForm<ContactFormValues>({
    resolver: zodResolver(emergencyContactSchema),
    defaultValues: { is_primary: false },
  });

  useEffect(() => {
    if (profile) {
      reset({
        full_name: profile.full_name,
        phone: profile.phone ?? "",
        city: profile.city ?? "",
        gender: profile.gender ?? undefined,
        date_of_birth: profile.date_of_birth ?? "",
        bio: profile.bio ?? "",
      });
    }
  }, [profile, reset]);

  const { data: contacts = [] } = useQuery({
    queryKey: ["emergency-contacts", user?.id],
    queryFn: () => getEmergencyContacts(user!.id),
    enabled: Boolean(user?.id),
  });

  const onSaveProfile = async (values: ProfileFormValues) => {
    if (!user) return;
    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: values.full_name,
        phone: values.phone || null,
        city: values.city,
        gender: values.gender || null,
        date_of_birth: values.date_of_birth || null,
        bio: values.bio || null,
      })
      .eq("id", user.id);

    if (error) {
      toast({ variant: "error", title: "Update failed", description: error.message });
      return;
    }
    await refreshProfile();
    toast({ variant: "success", title: "Profile updated" });
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setUploadingAvatar(true);
    try {
      const publicUrl = await uploadStorageFile("avatars", user.id, file);
      const { error } = await supabase
        .from("profiles")
        .update({ avatar_url: publicUrl })
        .eq("id", user.id);
      if (error) throw error;
      await refreshProfile();
      toast({ variant: "success", title: "Profile photo updated" });
    } catch (err) {
      toast({ variant: "error", title: "Upload failed", description: getErrorMessage(err) });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSendPhoneOtp = async () => {
    const phone = watch("phone") || profile?.phone || "";
    if (!phone) {
      toast({ variant: "error", title: "Enter your mobile number first" });
      return;
    }
    setOtpLoading(true);
    try {
      const res = await invokeEdgeFunction<{ message: string }>("verify-phone-otp", {
        action: "send",
        phone,
      });
      setOtpSent(true);
      toast({ variant: "info", title: "OTP Requested", description: res.message });
    } catch (err) {
      toast({ variant: "error", title: "OTP send failed", description: getErrorMessage(err) });
    } finally {
      setOtpLoading(false);
    }
  };

  const handleVerifyPhoneOtp = async () => {
    const phone = watch("phone") || profile?.phone || "";
    setOtpLoading(true);
    try {
      await invokeEdgeFunction("verify-phone-otp", {
        action: "verify",
        phone,
        otp: otpCode,
      });
      await refreshProfile();
      setOtpSent(false);
      setOtpCode("");
      toast({ variant: "success", title: "Mobile number verified!" });
    } catch (err) {
      toast({ variant: "error", title: "Verification failed", description: getErrorMessage(err) });
    } finally {
      setOtpLoading(false);
    }
  };

  const handleRequestProfileVerification = async () => {
    if (!user) return;
    const { error } = await supabase
      .from("profiles")
      .update({ verification_status: "pending" })
      .eq("id", user.id);
    // Note: verification_status is guarded by DB trigger for non-admins;
    // when profile has phone_verified + details, show guidance if trigger blocks direct change.
    if (error) {
      toast({
        variant: "info",
        title: "Verification Reviewed by Admin",
        description: "Upload your vehicle & license documents in My Vehicles to trigger admin verification.",
      });
    } else {
      await refreshProfile();
      toast({ variant: "success", title: "Verification requested" });
    }
  };

  const onAddContact = async (values: ContactFormValues) => {
    if (!user) return;
    const { error } = await supabase.from("emergency_contacts").insert({
      user_id: user.id,
      ...values,
    });
    if (error) {
      toast({ variant: "error", title: "Failed to add contact", description: error.message });
      return;
    }
    contactForm.reset({ name: "", phone: "", relationship: "", is_primary: false });
    qc.invalidateQueries({ queryKey: ["emergency-contacts", user.id] });
    toast({ variant: "success", title: "Emergency contact saved" });
  };

  const handleDeleteContact = async (id: string) => {
    const { error } = await supabase.from("emergency_contacts").delete().eq("id", id);
    if (error) {
      toast({ variant: "error", title: "Delete failed", description: error.message });
    } else {
      qc.invalidateQueries({ queryKey: ["emergency-contacts", user?.id] });
    }
  };

  return (
    <div className="space-y-6">
      <div className="card p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5 dark:border-slate-800">
          <div className="flex items-center gap-4">
            {profile?.avatar_url ? (
              <img src={profile.avatar_url} alt={profile.full_name} className="h-16 w-16 rounded-full object-cover" />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-navy-100 text-xl font-bold text-navy-700 dark:bg-navy-900 dark:text-navy-200">
                {profile?.full_name?.charAt(0) ?? "U"}
              </div>
            )}
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-navy-800 dark:text-slate-100">{profile?.full_name}</h1>
                {profile && <StatusPill status={profile.verification_status} />}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {profile?.email} · Email {profile?.email_verified ? "Verified" : "Unverified"} · Mobile{" "}
                {profile?.phone_verified ? "Verified" : "Unverified"}
              </p>
            </div>
          </div>

          <label className="btn-outline cursor-pointer text-xs">
            <Upload className="h-4 w-4" />
            {uploadingAvatar ? "Uploading..." : "Upload Photo"}
            <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
          </label>
        </div>

        <form onSubmit={handleSubmit(onSaveProfile)} className="mt-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Full Name</label>
              <input {...register("full_name")} className="input-field mt-1" />
              {errors.full_name && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.full_name.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">City</label>
              <input {...register("city")} className="input-field mt-1" />
              {errors.city && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.city.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Gender (Optional)</label>
              <select {...register("gender")} className="input-field mt-1">
                <option value="">Prefer not to specify</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
                <option value="prefer_not_to_say">Prefer not to say</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Date of Birth (18+)</label>
              <input type="date" {...register("date_of_birth")} className="input-field mt-1" />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Mobile Number</label>
            <div className="mt-1 flex flex-wrap gap-2">
              <input {...register("phone")} className="input-field flex-1" placeholder="+919876543210" />
              {profile?.phone_verified ? (
                <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 px-3 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" /> Verified
                </span>
              ) : (
                <button type="button" onClick={handleSendPhoneOtp} disabled={otpLoading} className="btn-outline">
                  <Phone className="h-4 w-4" /> Verify Mobile
                </button>
              )}
            </div>
            {errors.phone && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.phone.message}</p>}
          </div>

          {otpSent && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
              <input
                type="text"
                maxLength={6}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                placeholder="Enter 6-digit OTP"
                className="input-field max-w-xs"
              />
              <button type="button" onClick={handleVerifyPhoneOtp} disabled={otpLoading} className="btn-secondary">
                Confirm OTP
              </button>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Travel Bio</label>
            <textarea rows={3} {...register("bio")} className="input-field mt-1" placeholder="Frequent Indore–Bhopal traveller..." />
          </div>

          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={isSubmitting} className="btn-primary">
              {isSubmitting ? "Saving..." : "Save Profile"}
            </button>
            {profile?.verification_status !== "verified" && (
              <button type="button" onClick={handleRequestProfileVerification} className="btn-outline">
                <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" /> Verification Status Info
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Emergency Contacts */}
      <div className="card p-6">
        <h2 className="text-lg font-bold text-navy-800 dark:text-slate-100">Emergency Contacts</h2>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
          Saved trusted contacts used during Trip Sharing and Safety SOS alerts.
        </p>

        <div className="mt-4 space-y-2">
          {contacts.map((c) => (
            <div key={c.id} className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3 text-sm dark:border-slate-700">
              <div>
                <span className="font-semibold text-slate-900 dark:text-slate-100">{c.name}</span>{" "}
                <span className="text-xs text-slate-500 dark:text-slate-400">({c.relationship})</span>
                <p className="text-xs text-slate-600 dark:text-slate-400">{c.phone}</p>
              </div>
              <button
                type="button"
                onClick={() => handleDeleteContact(c.id)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/60 dark:hover:text-red-400"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>

        <form onSubmit={contactForm.handleSubmit(onAddContact)} className="mt-4 grid gap-3 sm:grid-cols-4">
          <input {...contactForm.register("name")} placeholder="Contact Name" className="input-field" />
          <input {...contactForm.register("phone")} placeholder="Phone Number" className="input-field" />
          <input {...contactForm.register("relationship")} placeholder="Relationship (e.g. Father)" className="input-field" />
          <button type="submit" className="btn-secondary">
            <Plus className="h-4 w-4" /> Add Contact
          </button>
        </form>
      </div>
    </div>
  );
}
