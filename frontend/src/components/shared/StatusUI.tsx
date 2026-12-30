import { useState, type ReactNode } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Inbox,
  PhoneCall,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import { cn } from "../../lib/utils";
import { invokeEdgeFunction } from "../../services/api";
import { useToast } from "../../app/providers/ToastProvider";
import { isSupabaseConfigured } from "../../lib/supabase";

export function SupabaseConfigBanner() {
  if (isSupabaseConfigured) return null;
  return (
    <div className="border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-center text-xs font-medium text-amber-900">
      Supabase environment variables are not configured yet. Copy{" "}
      <code className="rounded bg-amber-100 px-1.5 py-0.5">frontend/.env.example</code> to{" "}
      <code className="rounded bg-amber-100 px-1.5 py-0.5">frontend/.env</code> with your project URL and anon key.
    </div>
  );
}

export function VerifiedBadge({ verified, label = "Verified" }: { verified: boolean; label?: string }) {
  if (!verified) return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
      <ShieldCheck className="h-3.5 w-3.5" />
      {label}
    </span>
  );
}

const STATUS_STYLES: Record<string, string> = {
  verified: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  accepted: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  active: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  completed: "bg-navy-50 text-navy-700 ring-navy-200",
  resolved: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  pending: "bg-amber-50 text-amber-700 ring-amber-200",
  under_review: "bg-amber-50 text-amber-700 ring-amber-200",
  fully_booked: "bg-sky-50 text-sky-700 ring-sky-200",
  started: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  draft: "bg-slate-100 text-slate-700 ring-slate-200",
  unverified: "bg-slate-100 text-slate-700 ring-slate-200",
  rejected: "bg-red-50 text-red-700 ring-red-200",
  cancelled: "bg-red-50 text-red-700 ring-red-200",
  open: "bg-red-50 text-red-700 ring-red-200",
  dismissed: "bg-slate-100 text-slate-600 ring-slate-200",
};

export function StatusPill({ status }: { status: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ring-1",
        STATUS_STYLES[status] ?? "bg-slate-100 text-slate-700 ring-slate-200",
      )}
    >
      {status.replace(/_/g, " ")}
    </span>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="card flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-3 rounded-2xl bg-slate-100 p-3 text-slate-500">
        {icon ?? <Inbox className="h-6 w-6" />}
      </div>
      <h3 className="text-base font-semibold text-slate-900">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-slate-600">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
      <AlertTriangle className="mx-auto h-7 w-7 text-red-600" />
      <h3 className="mt-2 text-base font-semibold text-red-900">Unable to load data</h3>
      <p className="mt-1 text-sm text-red-700">{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn-outline mt-4">
          <RefreshCw className="h-4 w-4" /> Try Again
        </button>
      )}
    </div>
  );
}

export function CardSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="grid gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card animate-pulse p-5">
          <div className="flex items-center justify-between">
            <div className="h-4 w-1/3 rounded bg-slate-200" />
            <div className="h-5 w-20 rounded-full bg-slate-200" />
          </div>
          <div className="mt-4 h-3 w-2/3 rounded bg-slate-200" />
          <div className="mt-2 h-3 w-1/2 rounded bg-slate-200" />
        </div>
      ))}
    </div>
  );
}

export function SOSModal({
  open,
  onClose,
  rideId,
  bookingId,
}: {
  open: boolean;
  onClose: () => void;
  rideId?: string;
  bookingId?: string;
}) {
  const { toast } = useToast();
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [sentInfo, setSentInfo] = useState<{ contacts: number; disclaimer: string } | null>(null);

  if (!open) return null;

  const triggerSos = async () => {
    setSending(true);
    try {
      let latitude: number | undefined;
      let longitude: number | undefined;
      if ("geolocation" in navigator) {
        await new Promise<void>((resolve) => {
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              latitude = pos.coords.latitude;
              longitude = pos.coords.longitude;
              resolve();
            },
            () => resolve(),
            { timeout: 3500 },
          );
        });
      }

      const res = await invokeEdgeFunction<{
        emergency_contacts_found: number;
        disclaimer: string;
      }>("sos-alert", {
        ride_id: rideId,
        booking_id: bookingId,
        latitude,
        longitude,
        note: note || "Emergency SOS triggered during ride",
      });

      setSentInfo({
        contacts: res.emergency_contacts_found,
        disclaimer: res.disclaimer,
      });
      toast({
        variant: "success",
        title: "SOS Alert Logged",
        description: "Platform moderators and your emergency contacts record have been alerted.",
      });
    } catch (err: any) {
      toast({
        variant: "error",
        title: "Unable to send digital SOS",
        description: err?.message ?? "Please call 112 immediately for emergency help.",
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2.5 text-red-600">
            <ShieldAlert className="h-6 w-6" />
            <h2 className="text-lg font-bold text-slate-900">Safety SOS Center</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
          <strong>Important:</strong> SafarSaathi SOS logs your ride safety alert and notifies
          platform moderators. It is <strong>not</strong> a substitute for police or ambulance dispatch.
          In immediate danger, call <strong>112</strong> directly.
        </div>

        {sentInfo ? (
          <div className="mt-4 space-y-3 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900">
            <div className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              SOS Safety Alert Recorded
            </div>
            <p className="text-xs leading-relaxed">{sentInfo.disclaimer}</p>
            <p className="text-xs font-medium">
              Saved emergency contacts on file: {sentInfo.contacts}
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            <label className="block text-sm font-medium text-slate-700">
              Situation Note (optional)
              <textarea
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Describe what happened or current landmark..."
                className="input-field mt-1.5"
              />
            </label>
            <button
              type="button"
              onClick={triggerSos}
              disabled={sending}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-3 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
            >
              <ShieldAlert className="h-4 w-4" />
              {sending ? "Recording SOS Alert..." : "Log Safety SOS & Alert Moderators"}
            </button>
          </div>
        )}

        <div className="mt-4 flex gap-3 border-t border-slate-100 pt-4">
          <a
            href="tel:112"
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-red-300 bg-white px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50"
          >
            <PhoneCall className="h-4 w-4" /> Call 112 (India Emergency)
          </a>
          <button type="button" onClick={onClose} className="btn-outline">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
