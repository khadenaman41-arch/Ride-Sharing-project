import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  Bike,
  Car,
  CheckCircle2,
  Clock,
  Flag,
  Luggage,
  MapPin,
  Share2,
  Shield,
  Star,
  Users,
} from "lucide-react";
import { createBookingRequest, getRideDetails } from "../../services/api";
import { useAuth } from "../../app/providers/AuthProvider";
import { useToast } from "../../app/providers/ToastProvider";
import { RoutePreviewCard } from "../../components/maps/LocationInput";
import { CardSkeleton, ErrorState, StatusPill, VerifiedBadge } from "../../components/shared/StatusUI";
import { formatDateTime, formatFare, getErrorMessage } from "../../lib/utils";
import { supabase } from "../../lib/supabase";

export function RideDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();

  const [seatsRequested, setSeatsRequested] = useState(1);
  const [selectedStopId, setSelectedStopId] = useState<string>("");
  const [pickupNote, setPickupNote] = useState("");
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("");

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["ride-details", id],
    queryFn: () => getRideDetails(id!),
    enabled: Boolean(id),
  });

  const bookMutation = useMutation({
    mutationFn: () =>
      createBookingRequest({
        rideId: id!,
        seatsRequested,
        pickupNote,
        stopId: selectedStopId || null,
      }),
    onSuccess: () => {
      toast({
        variant: "success",
        title: "Booking request sent",
        description: "The ride provider has been notified. Track status in Bookings.",
      });
      navigate("/dashboard/bookings");
    },
    onError: (err) => {
      toast({ variant: "error", title: "Booking failed", description: getErrorMessage(err) });
    },
  });

  const handleShare = async () => {
    const shareUrl = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({
          title: `SafarSaathi ride: ${data?.ride.origin_name} to ${data?.ride.destination_name}`,
          url: shareUrl,
        });
      } else {
        await navigator.clipboard.writeText(shareUrl);
        toast({ variant: "info", title: "Trip link copied to clipboard" });
      }
    } catch {
      // Cancelled
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !data) return;
    const { error: repErr } = await supabase.from("reports").insert({
      reporter_id: user.id,
      reported_user_id: data.ride.provider_id,
      target_type: "ride",
      target_id: data.ride.id,
      reason: reportReason.trim() || "Suspicious ride listing",
    });
    if (repErr) {
      toast({ variant: "error", title: "Report failed", description: repErr.message });
    } else {
      toast({ variant: "success", title: "Report submitted", description: "Our safety team will review it." });
      setReportOpen(false);
      setReportReason("");
    }
  };

  if (isLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8">
        <CardSkeleton count={3} />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-8">
        <ErrorState message={getErrorMessage(error, "Ride not found")} onRetry={() => refetch()} />
      </div>
    );
  }

  const { ride, stops, provider, vehicle, reviews } = data;
  const isOwner = user?.id === ride.provider_id;
  const activeStop = stops.find((s) => s.id === selectedStopId);
  const unitPrice = activeStop?.price_from_origin ?? ride.price_per_seat;

  return (
    <div className="space-y-4 px-4 py-4">
      <div className="space-y-4">
        <div className="space-y-4">
          <div className="card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <StatusPill status={ride.status} />
                {ride.ride_type === "women_friendly" && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                    <Shield className="h-3 w-3" /> Women Friendly
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={handleShare} className="btn-outline py-1.5 text-xs">
                  <Share2 className="h-3.5 w-3.5 stroke-[1.5]" /> Share trip
                </button>
                {user && !isOwner && (
                  <button
                    type="button"
                    onClick={() => setReportOpen(!reportOpen)}
                    className="btn-outline py-1.5 text-xs text-red-600 dark:text-red-400"
                  >
                    <Flag className="h-3.5 w-3.5 stroke-[1.5]" /> Report
                  </button>
                )}
              </div>
            </div>

            <h1 className="mt-4 text-2xl font-medium text-slate-900 dark:text-slate-100 sm:text-3xl">
              {ride.origin_name} to {ride.destination_name}
            </h1>

            <div className="mt-5 grid gap-3 text-sm text-slate-700 dark:text-slate-300 sm:grid-cols-2">
              <div className="flex items-center gap-2.5">
                <Clock className="h-4 w-4 stroke-[1.5] text-slate-400 dark:text-slate-500" />
                <span className="font-mono text-xs sm:text-sm tabular">{formatDateTime(ride.departure_at)}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <MapPin className="h-4 w-4 stroke-[1.5] text-slate-400 dark:text-slate-500" />
                <span>Pickup: {ride.pickup_location}</span>
              </div>
              <div className="flex items-center gap-2.5 tabular">
                <Users className="h-4 w-4 stroke-[1.5] text-slate-400 dark:text-slate-500" />
                <span>
                  {ride.available_seats} of {ride.total_seats} seat(s) available
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <Luggage className="h-4 w-4 stroke-[1.5] text-slate-400 dark:text-slate-500" />
                <span>{ride.luggage_policy}</span>
              </div>
            </div>

            {ride.instructions && (
              <div className="mt-5 rounded-xl border border-slate-900/[0.06] bg-slate-50 p-4 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Provider notes</p>
                <p className="mt-1">{ride.instructions}</p>
              </div>
            )}

            {reportOpen && (
              <form onSubmit={handleReportSubmit} className="mt-4 rounded-xl border border-red-200 bg-red-50/70 p-4 dark:border-red-900/60 dark:bg-red-950/40">
                <label className="block text-xs font-medium text-red-900 dark:text-red-200">
                  Report reason
                  <input
                    type="text"
                    required
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    placeholder="Explain the issue with this ride or user"
                    className="input-field mt-1.5"
                  />
                </label>
                <div className="mt-2.5 flex gap-2">
                  <button type="submit" className="btn-accent py-1.5 text-xs">Submit report</button>
                  <button type="button" onClick={() => setReportOpen(false)} className="btn-outline py-1.5 text-xs">
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>

          <RoutePreviewCard
            originName={ride.origin_name}
            originLat={ride.origin_lat}
            originLng={ride.origin_lng}
            destName={ride.destination_name}
            destLat={ride.destination_lat}
            destLng={ride.destination_lng}
            stops={stops}
          />

          <div className="card p-6">
            <h2 className="text-lg font-medium text-slate-900 dark:text-slate-100">Ride provider and vehicle</h2>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-base font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  {provider?.full_name?.charAt(0) ?? "U"}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-slate-900 dark:text-slate-100">{provider?.full_name ?? "Verified member"}</span>
                    <VerifiedBadge verified={provider?.verification_status === "verified"} />
                  </div>
                  <div className="mt-0.5 flex items-center gap-3 font-mono text-xs text-slate-500 tabular dark:text-slate-400">
                    <span className="flex items-center gap-1 text-slate-700 dark:text-slate-300">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      {Number(provider?.average_rating ?? 0).toFixed(1)} ({provider?.total_reviews ?? 0} reviews)
                    </span>
                    <span>{provider?.completed_rides_count ?? 0} completed rides</span>
                  </div>
                </div>
              </div>

              {vehicle && (
                <div className="rounded-xl border border-slate-900/[0.06] bg-slate-50 px-4 py-3 text-sm dark:border-slate-800 dark:bg-slate-800/60">
                  <div className="flex items-center gap-2 font-medium text-slate-900 dark:text-slate-100">
                    {vehicle.vehicle_type === "bike" ? (
                      <Bike className="h-4 w-4 stroke-[1.5]" />
                    ) : (
                      <Car className="h-4 w-4 stroke-[1.5]" />
                    )}
                    {vehicle.manufacturer} {vehicle.model}
                  </div>
                  {vehicle.registration_number && (
                    <p className="mt-0.5 font-mono text-xs font-semibold text-navy-700 dark:text-emerald-400">
                      {vehicle.registration_number}
                    </p>
                  )}
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {vehicle.color ? `${vehicle.color} · ` : ""}
                    {ride.helmet_provided ? "Helmet provided · " : ""}
                    {vehicle.verification_status === "verified" ? "Verified vehicle" : "Verification pending"}
                  </p>
                </div>
              )}
            </div>

            {reviews.length > 0 && (
              <div className="mt-6 border-t border-slate-900/[0.06] pt-4 dark:border-slate-800">
                <h3 className="text-sm font-medium text-slate-800 dark:text-slate-200">Recent co-traveller reviews</h3>
                <div className="mt-3 space-y-2">
                  {reviews.map((rev) => (
                    <div key={rev.id} className="rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-800/60">
                      <div className="flex items-center gap-1 font-mono font-medium text-slate-800 tabular dark:text-slate-200">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" /> {rev.rating}/5
                      </div>
                      {rev.comment && <p className="mt-1 text-slate-600 dark:text-slate-400">{rev.comment}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div>
          <div className="card p-5">
            <div className="flex items-baseline justify-between border-b border-slate-900/[0.06] pb-4 dark:border-slate-800">
              <div>
                <p className="font-mono text-2xl font-medium text-slate-900 tabular dark:text-slate-100">
                  {formatFare(unitPrice, ride.payment_mode)}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {ride.payment_mode === "no_payment" || Number(unitPrice) === 0
                    ? "Free community seva ride"
                    : "per seat"}
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                <Shield className="h-4 w-4 stroke-[1.5]" /> OTP pickup
              </span>
            </div>

            {isOwner ? (
              <div className="mt-5 space-y-3">
                <p className="text-sm text-slate-600 dark:text-slate-400">You published this ride.</p>
                <Link to="/dashboard/my-rides" className="btn-primary w-full">
                  Manage requests
                </Link>
              </div>
            ) : ride.status !== "active" || ride.available_seats < 1 ? (
              <div className="mt-5 rounded-xl bg-slate-100 p-4 text-sm text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                This ride is currently <strong className="font-medium">{ride.status.replace(/_/g, " ")}</strong>.
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                {stops.length > 0 && (
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Drop-off point</label>
                    <select
                      value={selectedStopId}
                      onChange={(e) => setSelectedStopId(e.target.value)}
                      className="input-field mt-1"
                    >
                      <option value="">
                        Full route ({ride.destination_name} · {formatFare(ride.price_per_seat, ride.payment_mode)})
                      </option>
                      {stops.map((stop) => (
                        <option key={stop.id} value={stop.id}>
                          {stop.location_name}{" "}
                          {stop.price_from_origin != null
                            ? `(${formatFare(stop.price_from_origin, ride.payment_mode)})`
                            : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Seats needed</label>
                  <select
                    value={seatsRequested}
                    onChange={(e) => setSeatsRequested(Number(e.target.value))}
                    className="input-field mt-1 tabular"
                  >
                    {Array.from({ length: ride.available_seats }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>
                        {n} seat{n > 1 ? "s" : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Pickup note (optional)</label>
                  <textarea
                    rows={2}
                    value={pickupNote}
                    onChange={(e) => setPickupNote(e.target.value)}
                    placeholder="Mention luggage or exact boarding landmark"
                    className="input-field mt-1"
                  />
                </div>

                <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 text-sm font-medium dark:bg-slate-800/60">
                  <span className="text-slate-600 dark:text-slate-400">Estimated share</span>
                  <span className="font-mono text-base text-slate-900 tabular dark:text-slate-100">
                    {formatFare(unitPrice * seatsRequested, ride.payment_mode)}
                  </span>
                </div>

                {user ? (
                  <button
                    type="button"
                    disabled={bookMutation.isPending}
                    onClick={() => bookMutation.mutate()}
                    className="btn-secondary w-full py-3"
                  >
                    <CheckCircle2 className="h-4 w-4 stroke-[1.5]" />
                    {bookMutation.isPending ? "Sending request" : "Request booking"}
                  </button>
                ) : (
                  <Link to="/login" state={{ from: `/rides/${ride.id}` }} className="btn-primary w-full py-3">
                    Log in to request booking
                  </Link>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
