import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, CheckCircle2, KeyRound, Phone, X, XCircle } from "lucide-react";
import { useAuth } from "../../app/providers/AuthProvider";
import { useToast } from "../../app/providers/ToastProvider";
import {
  cancelRide,
  completeRide,
  getBookingContactDetails,
  getMyPublishedRides,
  getRideBookingsForProvider,
  respondToBooking,
  verifyRideOtp,
} from "../../services/api";
import { CardSkeleton, EmptyState, StatusPill, VerifiedBadge } from "../../components/shared/StatusUI";
import { formatDateTime, formatINR, getErrorMessage } from "../../lib/utils";

function RideRequestsPanel({ rideId }: { rideId: string }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [otpInputs, setOtpInputs] = useState<Record<string, string>>({});
  const [contactMap, setContactMap] = useState<Record<string, string>>({});

  const { data: bookings = [], isLoading } = useQuery({
    queryKey: ["ride-bookings-provider", rideId],
    queryFn: () => getRideBookingsForProvider(rideId),
  });

  const respondMut = useMutation({
    mutationFn: respondToBooking,
    onSuccess: (_data, vars) => {
      toast({
        variant: "success",
        title: vars.decision === "accepted" ? "Booking Accepted!" : "Booking Rejected",
      });
      qc.invalidateQueries({ queryKey: ["ride-bookings-provider", rideId] });
      qc.invalidateQueries({ queryKey: ["my-published-rides"] });
    },
    onError: (err) => toast({ variant: "error", title: "Action failed", description: getErrorMessage(err) }),
  });

  const otpMut = useMutation({
    mutationFn: ({ bookingId, code }: { bookingId: string; code: string }) => verifyRideOtp(bookingId, code),
    onSuccess: () => {
      toast({ variant: "success", title: "Pickup OTP Verified! Ride marked as started." });
      qc.invalidateQueries({ queryKey: ["ride-bookings-provider", rideId] });
      qc.invalidateQueries({ queryKey: ["my-published-rides"] });
    },
    onError: (err) => toast({ variant: "error", title: "Invalid OTP", description: getErrorMessage(err) }),
  });

  const loadContact = async (bookingId: string) => {
    try {
      const res = await getBookingContactDetails(bookingId);
      setContactMap((prev) => ({
        ...prev,
        [bookingId]: res?.passenger_phone || "Phone not shared",
      }));
    } catch (err) {
      toast({ variant: "error", title: "Unable to load phone", description: getErrorMessage(err) });
    }
  };

  if (isLoading) return <p className="text-xs text-slate-500 dark:text-slate-400">Loading booking requests...</p>;
  if (bookings.length === 0) return <p className="text-xs text-slate-500 dark:text-slate-400">No booking requests yet.</p>;

  return (
    <div className="mt-4 space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800">
      <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Passenger Requests</h4>
      {bookings.map((b: any) => (
        <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-3.5 text-sm dark:bg-slate-800/60">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-900 dark:text-slate-100">{b.passenger?.full_name ?? "Passenger"}</span>
              <VerifiedBadge verified={b.passenger?.verification_status === "verified"} />
              <StatusPill status={b.status} />
            </div>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              {b.seats_requested} seat(s) · {formatINR(b.total_amount)}
              {b.pickup_note ? ` · Note: "${b.pickup_note}"` : ""}
            </p>
            {contactMap[b.id] && (
              <p className="mt-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                Passenger Mobile: {contactMap[b.id]}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {b.status === "pending" && (
              <>
                <button
                  type="button"
                  disabled={respondMut.isPending}
                  onClick={() => respondMut.mutate({ bookingId: b.id, decision: "accepted" })}
                  className="btn-secondary py-1.5 text-xs"
                >
                  <Check className="h-3.5 w-3.5" /> Accept
                </button>
                <button
                  type="button"
                  disabled={respondMut.isPending}
                  onClick={() =>
                    respondMut.mutate({
                      bookingId: b.id,
                      decision: "rejected",
                      reason: "Seats unavailable for this segment",
                    })
                  }
                  className="btn-outline py-1.5 text-xs text-red-600 dark:text-red-400"
                >
                  <X className="h-3.5 w-3.5" /> Reject
                </button>
              </>
            )}

            {b.status === "accepted" && (
              <>
                <button type="button" onClick={() => loadContact(b.id)} className="btn-outline py-1.5 text-xs">
                  <Phone className="h-3.5 w-3.5" /> Phone
                </button>
                <Link to="/dashboard/messages" className="btn-outline py-1.5 text-xs">
                  Chat
                </Link>
                {b.otp_verified_at ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" /> OTP Verified
                  </span>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      maxLength={4}
                      placeholder="4-digit OTP"
                      value={otpInputs[b.id] ?? ""}
                      onChange={(e) => setOtpInputs((p) => ({ ...p, [b.id]: e.target.value }))}
                      className="input-field w-28 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => otpMut.mutate({ bookingId: b.id, code: otpInputs[b.id] ?? "" })}
                      className="btn-primary py-1.5 text-xs"
                    >
                      <KeyRound className="h-3.5 w-3.5" /> Verify
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

export function PublishedRidesPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState("");

  const { data: rides = [], isLoading } = useQuery({
    queryKey: ["my-published-rides", user?.id],
    queryFn: () => getMyPublishedRides(user!.id),
    enabled: Boolean(user?.id),
  });

  const completeMut = useMutation({
    mutationFn: completeRide,
    onSuccess: () => {
      toast({ variant: "success", title: "Ride marked as completed!" });
      qc.invalidateQueries({ queryKey: ["my-published-rides"] });
    },
    onError: (err) => toast({ variant: "error", title: "Failed", description: getErrorMessage(err) }),
  });

  const cancelMut = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => cancelRide(id, reason),
    onSuccess: () => {
      toast({ variant: "info", title: "Ride cancelled and passengers notified" });
      setCancellingId(null);
      setCancelReason("");
      qc.invalidateQueries({ queryKey: ["my-published-rides"] });
    },
    onError: (err) => toast({ variant: "error", title: "Failed", description: getErrorMessage(err) }),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-navy-800 dark:text-slate-100">My Published Rides</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">Review booking requests, verify pickup OTPs, and manage trips.</p>
        </div>
        <Link to="/dashboard/offer-ride" className="btn-secondary">
          Offer New Ride
        </Link>
      </div>

      {isLoading ? (
        <CardSkeleton count={3} />
      ) : rides.length === 0 ? (
        <EmptyState
          title="No published rides yet"
          description="Publish your first journey to receive booking requests from verified travellers."
          action={
            <Link to="/dashboard/offer-ride" className="btn-primary">
              Offer a Ride
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {rides.map((r: any) => (
            <div key={r.id} className="card p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2.5">
                    <StatusPill status={r.status} />
                    <span className="text-xs text-slate-500 dark:text-slate-400">{formatDateTime(r.departure_at)}</span>
                  </div>
                  <h2 className="mt-2 text-lg font-bold text-navy-800 dark:text-slate-100">
                    {r.origin_name} → {r.destination_name}
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Pickup: {r.pickup_location} · {r.available_seats}/{r.total_seats} seats open ·{" "}
                    {r.payment_mode === "no_payment" || Number(r.price_per_seat) === 0
                      ? "Free (No Payment)"
                      : `${formatINR(r.price_per_seat)}/seat`}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {["active", "fully_booked", "started"].includes(r.status) && (
                    <>
                      <button
                        type="button"
                        onClick={() => completeMut.mutate(r.id)}
                        className="btn-secondary py-1.5 text-xs"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Complete Ride
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCancellingId(r.id);
                          setCancelReason("");
                        }}
                        className="btn-outline py-1.5 text-xs text-red-600 dark:text-red-400"
                      >
                        <XCircle className="h-3.5 w-3.5" /> Cancel Ride
                      </button>
                    </>
                  )}
                </div>
              </div>

              {cancellingId === r.id && (
                <div className="mt-3 flex flex-wrap gap-2 rounded-xl border border-red-200 bg-red-50 p-3 dark:border-red-900/60 dark:bg-red-950/40">
                  <input
                    type="text"
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="Reason for cancelling ride (mandatory)"
                    className="input-field flex-1 text-xs"
                  />
                  <button
                    type="button"
                    disabled={cancelMut.isPending}
                    onClick={() => {
                      const trimmed = cancelReason.trim();
                      if (!trimmed) {
                        toast({
                          variant: "error",
                          title: "Reason required",
                          description: "Please enter a short reason before cancelling.",
                        });
                        return;
                      }
                      cancelMut.mutate({ id: r.id, reason: trimmed });
                    }}
                    className="btn-accent py-1.5 text-xs disabled:opacity-60"
                  >
                    {cancelMut.isPending ? "Cancelling..." : "Confirm Cancel"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCancellingId(null);
                      setCancelReason("");
                    }}
                    className="btn-outline py-1.5 text-xs"
                  >
                    Close
                  </button>
                </div>
              )}

              <RideRequestsPanel rideId={r.id} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
