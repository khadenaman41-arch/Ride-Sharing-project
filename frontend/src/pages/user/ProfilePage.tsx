import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { Link, useNavigate } from "react-router-dom";
import {
  Bell,
  Car,
  CheckCircle2,
  ChevronRight,
  Eye,
  EyeOff,
  History,
  LogOut,
  Moon,
  Pencil,
  Phone,
  Plus,
  Shield,
  ShieldCheck,
  Star,
  Sun,
  Trash2,
  Upload,
} from "lucide-react";
import { useAuth } from "../../app/providers/AuthProvider";
import { useTheme } from "../../app/providers/ThemeProvider";
import { useToast } from "../../app/providers/ToastProvider";
import { emergencyContactSchema, profileSchema } from "../../schemas";
import { supabase } from "../../lib/supabase";
import { getEmergencyContacts, uploadStorageFile } from "../../services/api";
import { StatusPill } from "../../components/shared/StatusUI";
import { getErrorMessage } from "../../lib/utils";

type ProfileFormValues = z.infer<typeof profileSchema>;
type ContactFormValues = z.infer<typeof emergencyContactSchema>;

export function ProfilePage() {
  const navigate = useNavigate();
  const { user, profile, isAdmin, refreshProfile, signOut } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();
  const { toast } = useToast();
  const qc = useQueryClient();

  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [demoOtp, setDemoOtp] = useState<string | null>(null);
  const [otpLoading, setOtpLoading] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [updatingPassword, setUpdatingPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false);
  const [editingContactId, setEditingContactId] = useState<string | null>(null);
  const [confirmDeleteContactId, setConfirmDeleteContactId] = useState<string | null>(null);
  const [editContactSaving, setEditContactSaving] = useState(false);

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

  const editContactForm = useForm<ContactFormValues>({
    resolver: zodResolver(emergencyContactSchema),
    defaultValues: { is_primary: false },
  });

  useEffect(() => {
    if (profile) {
      reset({
        full_name: profile.full_name,
        username: profile.username ?? "",
        phone: profile.phone ?? "",
        city: profile.city ?? "",
        gender: profile.gender ?? undefined,
        date_of_birth: profile.date_of_birth ?? "",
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
        username: values.username ? values.username.toLowerCase() : null,
        phone: values.phone || null,
        city: values.city,
        gender: values.gender || null,
        date_of_birth: values.date_of_birth || null,
      })
      .eq("id", user.id);

    if (error) {
      toast({
        variant: "error",
        title: "Update failed",
        description: error.message.includes("idx_profiles_username_unique")
          ? "That User ID is already taken. Please pick another one."
          : error.message.includes("idx_profiles_phone_digits_unique")
          ? "That mobile number is already registered with another account."
          : error.message,
      });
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

  const callPhoneOtp = async (body: Record<string, unknown>) => {
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData.session?.access_token;
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
    const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;
    const res = await fetch(`${supabaseUrl}/functions/v1/verify-phone-otp`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: supabaseAnonKey,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(payload?.error || "OTP request failed. Please try again.");
    }
    return payload as { message?: string; demo_otp?: string; provider?: string };
  };

  const handleSendPhoneOtp = async () => {
    const phone = watch("phone") || profile?.phone || "";
    if (!phone) {
      toast({ variant: "error", title: "Enter your mobile number first" });
      return;
    }
    setOtpLoading(true);
    try {
      const res = await callPhoneOtp({ action: "send", phone });
      setOtpSent(true);
      setDemoOtp(res.demo_otp ?? null);
      toast({
        variant: res.demo_otp ? "info" : "success",
        title: res.demo_otp ? "Test Mode OTP Generated" : "OTP Sent",
        description: res.message || "Enter the 6-digit OTP to verify.",
      });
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
      await callPhoneOtp({
        action: "verify",
        phone,
        otp: otpCode,
      });
      await refreshProfile();
      setOtpSent(false);
      setOtpCode("");
      setDemoOtp(null);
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
    if (values.is_primary) {
      await supabase
        .from("emergency_contacts")
        .update({ is_primary: false })
        .eq("user_id", user.id)
        .eq("is_primary", true);
    }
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

  const startEditContact = (contact: {
    id: string;
    name: string;
    phone: string;
    relationship: string;
    is_primary: boolean;
  }) => {
    setEditingContactId(contact.id);
    setConfirmDeleteContactId(null);
    editContactForm.reset({
      name: contact.name,
      phone: contact.phone,
      relationship: contact.relationship,
      is_primary: contact.is_primary,
    });
  };

  const onSaveEditContact = async (values: ContactFormValues) => {
    if (!user || !editingContactId) return;
    setEditContactSaving(true);
    try {
      if (values.is_primary) {
        await supabase
          .from("emergency_contacts")
          .update({ is_primary: false })
          .eq("user_id", user.id)
          .neq("id", editingContactId);
      }
      const { error } = await supabase
        .from("emergency_contacts")
        .update({
          name: values.name,
          phone: values.phone,
          relationship: values.relationship,
          is_primary: values.is_primary,
        })
        .eq("id", editingContactId)
        .eq("user_id", user.id);
      if (error) throw error;
      setEditingContactId(null);
      qc.invalidateQueries({ queryKey: ["emergency-contacts", user.id] });
      toast({ variant: "success", title: "Emergency contact updated" });
    } catch (err) {
      toast({ variant: "error", title: "Update failed", description: getErrorMessage(err) });
    } finally {
      setEditContactSaving(false);
    }
  };

  const handleDeleteContact = async (id: string) => {
    const { error } = await supabase.from("emergency_contacts").delete().eq("id", id);
    if (error) {
      toast({ variant: "error", title: "Delete failed", description: error.message });
    } else {
      setConfirmDeleteContactId(null);
      if (editingContactId === id) setEditingContactId(null);
      qc.invalidateQueries({ queryKey: ["emergency-contacts", user?.id] });
      toast({ variant: "info", title: "Emergency contact removed" });
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast({ variant: "error", title: "Password too short", description: "Password must be at least 8 characters." });
      return;
    }
    if (newPassword !== confirmNewPassword) {
      toast({ variant: "error", title: "Passwords do not match" });
      return;
    }
    setUpdatingPassword(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setUpdatingPassword(false);
    if (error) {
      toast({ variant: "error", title: "Password update failed", description: error.message });
      return;
    }
    setNewPassword("");
    setConfirmNewPassword("");
    toast({ variant: "success", title: "Password updated!", description: "You can now log in with your new password." });
  };

  return (
    <div className="space-y-4">
      {/* Mobile Quick App Menu */}
      <div className="card divide-y divide-slate-100 overflow-hidden dark:divide-slate-800">
        <Link
          to="/dashboard/vehicles"
          className="flex items-center justify-between px-4 py-3 text-sm font-medium text-slate-800 hover:bg-slate-50 dark:text-slate-100 dark:hover:bg-slate-800/60"
        >
          <span className="flex items-center gap-2.5">
            <Car className="h-4 w-4 text-emerald-600 dark:text-emerald-400" /> My Vehicles &amp; RC/DL Docs
          </span>
          <ChevronRight className="h-4 w-4 text-slate-400" />
        </Link>
        <Link
          to="/dashboard/history"
          className="flex items-center justify-between px-4 py-3 text-sm font-medium text-slate-800 hover:bg-slate-50 dark:text-slate-100 dark:hover:bg-slate-800/60"
        >
          <span className="flex items-center gap-2.5">
            <History className="h-4 w-4 text-emerald-600 dark:text-emerald-400" /> Bookings &amp; Ride History
          </span>
          <ChevronRight className="h-4 w-4 text-slate-400" />
        </Link>
        <Link
          to="/dashboard/notifications"
          className="flex items-center justify-between px-4 py-3 text-sm font-medium text-slate-800 hover:bg-slate-50 dark:text-slate-100 dark:hover:bg-slate-800/60"
        >
          <span className="flex items-center gap-2.5">
            <Bell className="h-4 w-4 text-emerald-600 dark:text-emerald-400" /> Notifications
          </span>
          <ChevronRight className="h-4 w-4 text-slate-400" />
        </Link>
        {isAdmin && (
          <Link
            to="/admin"
            className="flex items-center justify-between bg-navy-50 px-4 py-3 text-sm font-semibold text-navy-700 hover:bg-navy-100 dark:bg-navy-900/60 dark:text-navy-200"
          >
            <span className="flex items-center gap-2.5">
              <Shield className="h-4 w-4" /> Main Admin Panel
            </span>
            <ChevronRight className="h-4 w-4" />
          </Link>
        )}
        <button
          type="button"
          onClick={toggleTheme}
          className="flex w-full items-center justify-between px-4 py-3 text-sm font-medium text-slate-800 hover:bg-slate-50 dark:text-slate-100 dark:hover:bg-slate-800/60"
        >
          <span className="flex items-center gap-2.5">
            {resolvedTheme === "dark" ? (
              <Sun className="h-4 w-4 text-amber-500" />
            ) : (
              <Moon className="h-4 w-4 text-navy-700" />
            )}
            Appearance
          </span>
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {resolvedTheme === "dark" ? "Dark Mode" : "Light Mode"}
          </span>
        </button>
        <button
          type="button"
          onClick={async () => {
            await signOut();
            navigate("/login", { replace: true });
          }}
          className="flex w-full items-center justify-between px-4 py-3 text-sm font-medium text-red-600 hover:bg-red-50/70 dark:text-red-400 dark:hover:bg-red-950/40"
        >
          <span className="flex items-center gap-2.5">
            <LogOut className="h-4 w-4" /> Log out
          </span>
        </button>
      </div>

      <div className="card p-5">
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
                {profile?.username ? `@${profile.username} · ` : ""}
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
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Used to log in instead of email.</p>
              )}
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
            <div className="space-y-2 rounded-xl bg-slate-50 p-3.5 dark:bg-slate-800/60">
              {demoOtp && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-200">
                  SMS gateway abhi connected nahi hai (Test Mode). Verification OTP:{" "}
                  <strong className="font-mono text-sm tracking-widest">{demoOtp}</strong>
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2">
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
            </div>
          )}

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

      {/* Set / Change Password */}
      <div className="card p-6">
        <h2 className="text-lg font-bold text-navy-800 dark:text-slate-100">Set or Change Password</h2>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
          Use this form to update your password or finish a password reset link.
        </p>
        <form onSubmit={handleUpdatePassword} className="mt-4 grid items-end gap-3 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">New Password</label>
            <div className="relative mt-1">
              <input
                type={showNewPassword ? "text" : "password"}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min 8 characters"
                className="input-field pr-10"
              />
              <button
                type="button"
                onClick={() => setShowNewPassword((prev) => !prev)}
                aria-label={showNewPassword ? "Hide new password" : "Show new password"}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
              >
                {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Confirm Password</label>
            <div className="relative mt-1">
              <input
                type={showConfirmNewPassword ? "text" : "password"}
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                placeholder="Re-enter password"
                className="input-field pr-10"
              />
              <button
                type="button"
                onClick={() => setShowConfirmNewPassword((prev) => !prev)}
                aria-label={showConfirmNewPassword ? "Hide confirm password" : "Show confirm password"}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
              >
                {showConfirmNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <button type="submit" disabled={updatingPassword} className="btn-primary">
            {updatingPassword ? "Updating..." : "Update Password"}
          </button>
        </form>
      </div>

      {/* Emergency Contacts */}
      <div className="card p-6">
        <h2 className="text-lg font-bold text-navy-800 dark:text-slate-100">Emergency Contacts</h2>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
          Saved trusted contacts used during Trip Sharing and Safety SOS alerts.
        </p>

        <div className="mt-4 space-y-2.5">
          {contacts.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-300 px-4 py-5 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
              No emergency contacts saved yet. Add a trusted family member or friend below.
            </p>
          ) : (
            contacts.map((c) => {
              const isEditing = editingContactId === c.id;
              return (
                <div
                  key={c.id}
                  className="rounded-xl border border-slate-200 px-4 py-3 text-sm dark:border-slate-700"
                >
                  {isEditing ? (
                    <form onSubmit={editContactForm.handleSubmit(onSaveEditContact)} className="space-y-3">
                      <div className="grid gap-3 sm:grid-cols-3">
                        <div>
                          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                            Contact Name
                          </label>
                          <input {...editContactForm.register("name")} className="input-field mt-1" />
                          {editContactForm.formState.errors.name && (
                            <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                              {editContactForm.formState.errors.name.message}
                            </p>
                          )}
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                            Phone Number
                          </label>
                          <input {...editContactForm.register("phone")} className="input-field mt-1" />
                          {editContactForm.formState.errors.phone && (
                            <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                              {editContactForm.formState.errors.phone.message}
                            </p>
                          )}
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                            Relationship
                          </label>
                          <input {...editContactForm.register("relationship")} className="input-field mt-1" />
                          {editContactForm.formState.errors.relationship && (
                            <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                              {editContactForm.formState.errors.relationship.message}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                          <input
                            type="checkbox"
                            {...editContactForm.register("is_primary")}
                            className="h-4 w-4 rounded border-slate-300"
                          />
                          Set as primary emergency contact
                        </label>
                        <div className="flex gap-2">
                          <button type="submit" disabled={editContactSaving} className="btn-secondary py-1.5 text-xs">
                            {editContactSaving ? "Saving..." : "Save Changes"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingContactId(null)}
                            className="btn-outline py-1.5 text-xs"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    </form>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-slate-900 dark:text-slate-100">{c.name}</span>
                          <span className="text-xs text-slate-500 dark:text-slate-400">({c.relationship})</span>
                          {c.is_primary && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                              <Star className="h-3 w-3 fill-current" /> Primary
                            </span>
                          )}
                        </div>
                        <a
                          href={`tel:${c.phone}`}
                          className="mt-0.5 inline-block text-xs font-medium text-navy-700 hover:underline dark:text-navy-300"
                        >
                          {c.phone}
                        </a>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => startEditContact(c)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-navy-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-navy-300"
                          title="Edit contact"
                          aria-label={`Edit ${c.name}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        {confirmDeleteContactId === c.id ? (
                          <div className="flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2 py-1 text-xs dark:border-red-900 dark:bg-red-950/60">
                            <span className="font-medium text-red-700 dark:text-red-300">Delete?</span>
                            <button
                              type="button"
                              onClick={() => handleDeleteContact(c.id)}
                              className="font-semibold text-red-700 underline dark:text-red-300"
                            >
                              Yes
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteContactId(null)}
                              className="text-slate-600 underline dark:text-slate-300"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteContactId(c.id)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/60 dark:hover:text-red-400"
                            title="Delete contact"
                            aria-label={`Delete ${c.name}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        <form onSubmit={contactForm.handleSubmit(onAddContact)} className="mt-5 space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800">
          <div className="grid items-end gap-3 sm:grid-cols-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Contact Name</label>
              <input
                {...contactForm.register("name")}
                placeholder="e.g. Rajesh Sharma"
                className="input-field mt-1"
              />
              {contactForm.formState.errors.name && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">{contactForm.formState.errors.name.message}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Phone Number</label>
              <input
                {...contactForm.register("phone")}
                placeholder="e.g. 9876543210"
                className="input-field mt-1"
              />
              {contactForm.formState.errors.phone && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">{contactForm.formState.errors.phone.message}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">Relationship</label>
              <input
                {...contactForm.register("relationship")}
                placeholder="e.g. Father / Friend"
                className="input-field mt-1"
              />
              {contactForm.formState.errors.relationship && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">{contactForm.formState.errors.relationship.message}</p>
              )}
            </div>
            <button type="submit" className="btn-secondary">
              <Plus className="h-4 w-4" /> Add Contact
            </button>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-400">
            <input
              type="checkbox"
              {...contactForm.register("is_primary")}
              className="h-4 w-4 rounded border-slate-300"
            />
            Mark as primary emergency contact
          </label>
        </form>
      </div>
    </div>
  );
}
