import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { KeyRound, MessageSquare, Phone, Share2, ShieldAlert, Star, XCircle } from "lucide-react";
import { useAuth } from "../../app/providers/AuthProvider";
import { useToast } from "../../app/providers/ToastProvider";
import { cancelBooking, getBookingContactDetails, getMyBookings } from "../../services/api";
import { supabase } from "../../lib/supabase";
import { CardSkeleton, EmptyState, SOSModal, StatusPill, VerifiedBadge } from "../../components/shared/StatusUI";
import { formatDateTime, formatINR, getErrorMessage } from "../../lib/utils";

export function BookingsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();

  const [sosTarget, setSosTarget] = useState<{ rideId?: string; bookingId?: string } | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [reviewBooking, setReviewBooking] = useState<any | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [phoneMap, setPhoneMap] = useState<Record<string, string>>({});

  const { data: bookings = [], isLoading } = useQuery({
    queryKey: ["my-bookings", user?.id],
    queryFn: () => getMyBookings(user!.id),
    enabled: Boolean(user?.id),
  });

  const cancelMut = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => cancelBooking(id, reason),
    onSuccess: () => {
      toast({ variant: "info", title: "Booking cancelled" });
      setCancellingId(null);
      setCancelReason("");
      qc.invalidateQueries({ queryKey: ["my-bookings"] });
    },
    onError: (err) => toast({ variant: "error", title: "Cancellation failed", description: getErrorMessage(err) }),
  });

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !reviewBooking) return;
    const { error } = await supabase.from("reviews").insert({
      booking_id: reviewBooking.id,
      reviewer_id: user.id,
      reviewee_id: reviewBooking.rides.provider_id,
      rating,
      comment: comment.trim() || null,
    });
    if (error) {
      toast({ variant: "error", title: "Review failed", description: error.message });
    } else {
      toast({ variant: "success", title: "Thank you for reviewing your ride!" });
      setReviewBooking(null);
      setComment("");
      qc.invalidateQueries({ queryKey: ["my-bookings"] });
    }
  };

  const loadContact = async (bookingId: string) => {
    try {
      const res = await getBookingContactDetails(bookingId);
      setPhoneMap((p) => ({ ...p, [bookingId]: res?.provider_phone || "Not shared" }));
    } catch (err) {
      toast({ variant: "error", title: "Unable to load phone", description: getErrorMessage(err) });
    }
  };

  const shareTrip = async (b: any) => {
    const text = `SafarSaathi Trip: ${b.rides?.origin_name} to ${b.rides?.destination_name} on ${formatDateTime(
      b.rides?.departure_at,
    )} with ${b.provider?.full_name ?? "Provider"}.`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "My SafarSaathi Trip", text, url: `${window.location.origin}/rides/${b.ride_id}` });
      } else {
        await navigator.clipboard.writeText(text);
        toast({ variant: "info", title: "Trip summary copied to clipboard" });
      }
    } catch {
      // Cancelled
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-800 dark:text-slate-100">My Bookings</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          View your booking status, pickup OTP, provider contact, and completed journeys.
        </p>
      </div>

      {isLoading ? (
        <CardSkeleton count={3} />
      ) : bookings.length === 0 ? (
        <EmptyState
          title="No bookings yet"
          description="Search available bike and car rides to send your first booking request."
          action={
            <Link to="/rides" className="btn-primary">
              Find a Ride
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {bookings.map((b: any) => (
            <div key={b.id} className="card p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill status={b.status} />
                    {b.rides?.departure_at && (
                      <span className="text-xs text-slate-500 dark:text-slate-400">{formatDateTime(b.rides.departure_at)}</span>
                    )}
                  </div>
                  <h2 className="mt-2 text-lg font-bold text-navy-800 dark:text-slate-100">
                    {b.rides?.origin_name} → {b.rides?.destination_name}
                  </h2>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                    <span>Provider: <strong className="text-slate-800 dark:text-slate-200">{b.provider?.full_name ?? "Member"}</strong></span>
                    <VerifiedBadge verified={b.provider?.verification_status === "verified"} />
                    <span>· {b.seats_requested} seat(s) · {formatINR(b.total_amount)}</span>
                  </div>
                  {phoneMap[b.id] && (
                    <p className="mt-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      Provider Mobile: {phoneMap[b.id]}
                    </p>
                  )}
                </div>

                {b.status === "accepted" && b.otp_code && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-center dark:border-emerald-800/60 dark:bg-emerald-950/50">
                    <span className="flex items-center justify-center gap-1 text-[11px] font-semibold uppercase text-emerald-700 dark:text-emerald-400">
                      <KeyRound className="h-3.5 w-3.5" /> Pickup OTP
                    </span>
                    <p className="mt-0.5 text-xl font-extrabold tracking-widest text-navy-800 dark:text-slate-100">
                      {b.otp_code}
                    </p>
                  </div>
                )}
              </div>

              <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                {b.status === "accepted" && (
                  <>
                    <Link to="/dashboard/messages" className="btn-primary py-1.5 text-xs">
                      <MessageSquare className="h-3.5 w-3.5" /> Chat Provider
                    </Link>
                    <button type="button" onClick={() => loadContact(b.id)} className="btn-outline py-1.5 text-xs">
                      <Phone className="h-3.5 w-3.5" /> Contact
                    </button>
                    <button type="button" onClick={() => shareTrip(b)} className="btn-outline py-1.5 text-xs">
                      <Share2 className="h-3.5 w-3.5" /> Share Trip
                    </button>
                    <button
                      type="button"
                      onClick={() => setSosTarget({ rideId: b.ride_id, bookingId: b.id })}
                      className="inline-flex items-center gap-1 rounded-xl border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300 dark:hover:bg-red-950"
                    >
                      <ShieldAlert className="h-3.5 w-3.5" /> SOS
                    </button>
                  </>
                )}

                {["pending", "accepted"].includes(b.status) && (
                  <button
                    type="button"
                    onClick={() => {
                      setCancellingId(b.id);
                      setCancelReason("");
                    }}
                    className="btn-outline py-1.5 text-xs text-red-600 dark:text-red-400"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Cancel Booking
                  </button>
                )}

                {b.status === "completed" && !b.has_reviewed && (
                  <button
                    type="button"
                    onClick={() => setReviewBooking(b)}
                    className="btn-secondary py-1.5 text-xs"
                  >
                    <Star className="h-3.5 w-3.5" /> Rate & Review
                  </button>
                )}
              </div>

              {cancellingId === b.id && (
                <div className="mt-3 flex flex-wrap gap-2 rounded-xl border border-red-200 bg-red-50 p-3 dark:border-red-900/60 dark:bg-red-950/40">
                  <input
                    type="text"
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="Reason for cancelling (mandatory)"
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
                      cancelMut.mutate({ id: b.id, reason: trimmed });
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
            </div>
          ))}
        </div>
      )}

      {reviewBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[2px] dark:bg-black/70">
          <form onSubmit={submitReview} className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-lg font-bold text-navy-800 dark:text-slate-100">
              Review {reviewBooking.provider?.full_name ?? "Provider"}
            </h3>
            <div className="mt-4">
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Rating (1–5)</label>
              <select
                value={rating}
                onChange={(e) => setRating(Number(e.target.value))}
                className="input-field mt-1"
              >
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>{n} Star{n > 1 ? "s" : ""}</option>
                ))}
              </select>
            </div>
            <div className="mt-3">
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Review Comment</label>
              <textarea
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Punctuality, driving safety, and communication..."
                className="input-field mt-1"
              />
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setReviewBooking(null)} className="btn-outline">
                Cancel
              </button>
              <button type="submit" className="btn-secondary">
                Submit Review
              </button>
            </div>
          </form>
        </div>
      )}

      <SOSModal
        open={Boolean(sosTarget)}
        onClose={() => setSosTarget(null)}
        rideId={sosTarget?.rideId}
        bookingId={sosTarget?.bookingId}
      />
    </div>
  );
}
