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
    <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs font-medium text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-200">
      Supabase environment variables are not configured. Copy{" "}
      <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono dark:bg-amber-900/60">frontend/.env.example</code> to{" "}
      <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono dark:bg-amber-900/60">frontend/.env</code>.
    </div>
  );
}

export function VerifiedBadge({ verified, label = "Verified" }: { verified: boolean; label?: string }) {
  if (!verified) return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-[6px] bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800 ring-1 ring-emerald-700/15 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-500/25">
      <ShieldCheck className="h-3.5 w-3.5 stroke-[1.5]" />
      {label}
    </span>
  );
}

const STATUS_STYLES: Record<string, string> = {
  verified: "bg-emerald-50 text-emerald-800 ring-emerald-700/15 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-500/25",
  accepted: "bg-emerald-50 text-emerald-800 ring-emerald-700/15 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-500/25",
  active: "bg-emerald-50 text-emerald-800 ring-emerald-700/15 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-500/25",
  completed: "bg-navy-50 text-navy-700 ring-navy-700/15 dark:bg-navy-900/60 dark:text-navy-200 dark:ring-navy-400/25",
  resolved: "bg-emerald-50 text-emerald-800 ring-emerald-700/15 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-500/25",
  pending: "bg-amber-50 text-amber-800 ring-amber-700/15 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-500/25",
  under_review: "bg-amber-50 text-amber-800 ring-amber-700/15 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-500/25",
  fully_booked: "bg-slate-100 text-slate-800 ring-slate-900/10 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-600/40",
  started: "bg-navy-50 text-navy-700 ring-navy-700/15 dark:bg-navy-900/60 dark:text-navy-200 dark:ring-navy-400/25",
  draft: "bg-slate-100 text-slate-700 ring-slate-900/10 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-600/40",
  unverified: "bg-slate-100 text-slate-700 ring-slate-900/10 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-600/40",
  rejected: "bg-red-50 text-red-700 ring-red-700/15 dark:bg-red-950/60 dark:text-red-300 dark:ring-red-500/25",
  cancelled: "bg-red-50 text-red-700 ring-red-700/15 dark:bg-red-950/60 dark:text-red-300 dark:ring-red-500/25",
  open: "bg-red-50 text-red-700 ring-red-700/15 dark:bg-red-950/60 dark:text-red-300 dark:ring-red-500/25",
  dismissed: "bg-slate-100 text-slate-600 ring-slate-900/10 dark:bg-slate-800 dark:text-slate-400 dark:ring-slate-600/40",
};

export function StatusPill({ status }: { status: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-[6px] px-2 py-0.5 text-xs font-medium capitalize ring-1",
        STATUS_STYLES[status] ?? "bg-slate-100 text-slate-700 ring-slate-900/10 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-600/40",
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
      <div className="mb-3 rounded-xl bg-slate-100 p-3 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
        {icon ?? <Inbox className="h-5 w-5 stroke-[1.5]" />}
      </div>
      <h3 className="text-base font-medium text-slate-900 dark:text-slate-100">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">{description}</p>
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
    <div className="rounded-2xl border border-red-200 bg-red-50/70 p-6 text-center dark:border-red-900/60 dark:bg-red-950/40">
      <AlertTriangle className="mx-auto h-6 w-6 stroke-[1.5] text-red-600 dark:text-red-400" />
      <h3 className="mt-2 text-base font-medium text-red-900 dark:text-red-200">Unable to load data</h3>
      <p className="mt-1 text-sm text-red-700 dark:text-red-300">{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn-outline mt-4">
          <RefreshCw className="h-4 w-4 stroke-[1.5]" /> Try again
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
            <div className="h-4 w-1/3 rounded bg-slate-200 dark:bg-slate-700" />
            <div className="h-5 w-20 rounded-[6px] bg-slate-200 dark:bg-slate-700" />
          </div>
          <div className="mt-4 h-3 w-2/3 rounded bg-slate-200 dark:bg-slate-700" />
          <div className="mt-2 h-3 w-1/2 rounded bg-slate-200 dark:bg-slate-700" />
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
        title: "SOS alert logged",
        description: "Platform moderators and your emergency contacts record have been alerted.",
      });
    } catch (err: any) {
      toast({
        variant: "error",
        title: "Unable to send digital SOS",
        description: err?.message ?? "Call 112 immediately for emergency assistance.",
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px] dark:bg-black/70">
      <div className="w-full max-w-md rounded-2xl border border-slate-900/10 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2.5 text-red-600 dark:text-red-400">
            <ShieldAlert className="h-5 w-5 stroke-[1.5]" />
            <h2 className="text-lg font-medium text-slate-900 dark:text-slate-100">Safety SOS center</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-[8px] p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5 stroke-[1.5]" />
          </button>
        </div>

        <div className="mt-3 rounded-xl border border-red-200 bg-red-50/70 p-3 text-xs text-red-900 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200">
          SafarSaathi SOS logs your ride alert and notifies platform moderators. It is not a
          substitute for police or ambulance dispatch. In immediate danger, call <strong>112</strong>{" "}
          directly.
        </div>

        {sentInfo ? (
          <div className="mt-4 space-y-3 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200">
            <div className="flex items-center gap-2 font-medium">
              <CheckCircle2 className="h-5 w-5 stroke-[1.5] text-emerald-700 dark:text-emerald-400" />
              SOS alert recorded
            </div>
            <p className="text-xs leading-relaxed">{sentInfo.disclaimer}</p>
            <p className="text-xs font-medium">
              Saved emergency contacts on file: {sentInfo.contacts}
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Situation note (optional)
              <textarea
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Describe what happened or current landmark"
                className="input-field mt-1.5"
              />
            </label>
            <button
              type="button"
              onClick={triggerSos}
              disabled={sending}
              className="inline-flex w-full items-center justify-center gap-2 rounded-[10px] bg-red-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
            >
              <ShieldAlert className="h-4 w-4 stroke-[1.5]" />
              {sending ? "Recording SOS alert" : "Log safety SOS and alert moderators"}
            </button>
          </div>
        )}

        <div className="mt-4 flex gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
          <a
            href="tel:112"
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-[10px] border border-red-300 bg-white px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50 dark:border-red-800/70 dark:bg-slate-800 dark:text-red-300 dark:hover:bg-red-950/60"
          >
            <PhoneCall className="h-4 w-4 stroke-[1.5]" /> Call 112 (India emergency)
          </a>
          <button type="button" onClick={onClose} className="btn-outline">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
