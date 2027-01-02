import { useQuery } from "@tanstack/react-query";
import {
  Bike,
  Calendar,
  Car,
  CheckCircle2,
  ExternalLink,
  Mail,
  MapPin,
  Phone,
  Star,
  User,
  X,
} from "lucide-react";
import { getAdminMemberDetails } from "../../services/api";
import { CardSkeleton, StatusPill } from "../shared/StatusUI";
import { formatDateOnly, formatDateTime, formatINR } from "../../lib/utils";

export interface SelectedMember {
  id: string;
  label?: string;
}

export function AdminMemberModal({
  member,
  onClose,
  onSelectMember,
}: {
  member: SelectedMember | null;
  onClose: () => void;
  onSelectMember: (next: SelectedMember) => void;
}) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["admin-member-details", member?.id],
    queryFn: () => getAdminMemberDetails(member!.id),
    enabled: Boolean(member?.id),
  });

  if (!member) return null;

  const profile = data?.profile;
  const initials = (profile?.full_name ?? "U")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 sm:p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-4 dark:border-slate-800 dark:bg-slate-800/60">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-navy-100 text-sm font-bold text-navy-700 dark:bg-navy-900 dark:text-navy-200">
              {profile?.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt={profile.full_name}
                  className="h-full w-full object-cover"
                />
              ) : (
                initials
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-lg font-bold text-navy-800 dark:text-slate-100">
                  {profile?.full_name ?? "Loading profile..."}
                </h2>
                {member.label && (
                  <span className="rounded-full bg-navy-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-navy-700 dark:bg-navy-900 dark:text-navy-200">
                    {member.label}
                  </span>
                )}
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                {profile?.username && <span className="font-mono">@{profile.username}</span>}
                {profile && <StatusPill status={profile.verification_status} />}
                {profile?.is_suspended && (
                  <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-semibold text-red-700 dark:bg-red-950/60 dark:text-red-300">
                    Suspended
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close member details"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {isLoading ? (
            <CardSkeleton count={3} />
          ) : isError || !profile ? (
            <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
              Unable to load full member details right now.
            </p>
          ) : (
            <>
              {/* Contact Details */}
              <div className="grid gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs dark:border-slate-800 dark:bg-slate-800/40 sm:grid-cols-2">
                <div className="flex items-center gap-2">
                  <Phone className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  {profile.phone ? (
                    <a
                      href={`tel:${profile.phone}`}
                      className="font-semibold text-slate-800 underline-offset-2 hover:underline dark:text-slate-100"
                    >
                      {profile.phone}
                    </a>
                  ) : (
                    <span className="text-slate-400">No phone</span>
                  )}
                  {profile.phone_verified && (
                    <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                      OTP OK
                    </span>
                  )}
                </div>

                <div className="flex min-w-0 items-center gap-2">
                  <Mail className="h-4 w-4 shrink-0 text-navy-600 dark:text-navy-300" />
                  <a
                    href={`mailto:${profile.email}`}
                    className="truncate font-semibold text-slate-800 underline-offset-2 hover:underline dark:text-slate-100"
                  >
                    {profile.email}
                  </a>
                </div>

                <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                  <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
                  <span>{profile.city || "City not set"}</span>
                </div>

                <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                  <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
                  <span>Joined: {formatDateOnly(profile.created_at)}</span>
                </div>

                {profile.gender && (
                  <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                    <User className="h-4 w-4 shrink-0 text-slate-400" />
                    <span className="capitalize">{profile.gender.replace(/_/g, " ")}</span>
                  </div>
                )}
              </div>

              {/* KPI Stats */}
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/70 p-3 text-center dark:border-emerald-900/60 dark:bg-emerald-950/30">
                  <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                    Completed
                  </p>
                  <p className="mt-1 font-mono text-xl font-bold text-navy-800 dark:text-slate-100">
                    {profile.completed_rides_count}
                  </p>
                </div>
                <div className="rounded-xl border border-red-200/80 bg-red-50/70 p-3 text-center dark:border-red-900/60 dark:bg-red-950/30">
                  <p className="text-[11px] font-medium text-red-700 dark:text-red-400">
                    Cancelled
                  </p>
                  <p className="mt-1 font-mono text-xl font-bold text-navy-800 dark:text-slate-100">
                    {profile.cancellation_count}
                  </p>
                </div>
                <div className="rounded-xl border border-amber-200/80 bg-amber-50/70 p-3 text-center dark:border-amber-900/60 dark:bg-amber-950/30">
                  <p className="text-[11px] font-medium text-amber-700 dark:text-amber-400">
                    Rating
                  </p>
                  <p className="mt-1 flex items-center justify-center gap-1 font-mono text-xl font-bold text-navy-800 dark:text-slate-100">
                    <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                    {Number(profile.average_rating ?? 0).toFixed(1)}
                  </p>
                </div>
              </div>

              {/* Vehicles */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Vehicles ({data.vehicles.length})
                </h3>
                {data.vehicles.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No vehicles added yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {data.vehicles.map((v: any) => (
                      <div
                        key={v.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs dark:border-slate-800"
                      >
                        <div className="flex items-center gap-2">
                          {v.vehicle_type === "bike" ? (
                            <Bike className="h-4 w-4 text-slate-500" />
                          ) : (
                            <Car className="h-4 w-4 text-slate-500" />
                          )}
                          <div>
                            <p className="font-mono font-bold text-navy-800 dark:text-slate-100">
                              {v.registration_number}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {String(v.vehicle_type ?? "").toUpperCase()}
                              {v.manufacturer ? ` · ${v.manufacturer} ${v.model ?? ""}` : ""}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusPill status={v.verification_status} />
                          <a
                            href="https://vehicleinfo.app/"
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => navigator.clipboard?.writeText(v.registration_number).catch(() => {})}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-navy-700 hover:bg-slate-50 dark:border-slate-700 dark:text-emerald-400"
                          >
                            <ExternalLink className="h-3 w-3" /> RC
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Passenger Bookings */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Recent Rides Taken as Passenger ({data.bookings.length})
                </h3>
                {data.bookings.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No passenger bookings yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {data.bookings.map((b: any) => {
                      const ride = b.rides;
                      const driver = ride?.provider;
                      const isFree = ride?.payment_mode === "no_payment" || Number(b.total_amount) === 0;
                      return (
                        <div
                          key={b.id}
                          className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs dark:border-slate-800"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="font-semibold text-navy-800 dark:text-slate-100">
                              {ride?.origin_name} → {ride?.destination_name}
                            </p>
                            <StatusPill status={b.status} />
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                            <span>
                              Driver:{" "}
                              {driver?.id ? (
                                <button
                                  type="button"
                                  onClick={() => onSelectMember({ id: driver.id, label: "Driver" })}
                                  className="font-semibold text-navy-700 underline-offset-2 hover:underline dark:text-emerald-400"
                                >
                                  {driver.full_name}
                                </button>
                              ) : (
                                "Unknown"
                              )}
                            </span>
                            <span>{b.seats_requested} seat(s)</span>
                            <span>{isFree ? "Free" : formatINR(Number(b.total_amount ?? 0))}</span>
                            {b.completed_at ? (
                              <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                                <CheckCircle2 className="h-3 w-3" />
                                Completed: {formatDateTime(b.completed_at)}
                              </span>
                            ) : (
                              <span>Booked: {formatDateTime(b.created_at)}</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Driver Offered Rides */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Recent Rides Offered as Driver ({data.offeredRides.length})
                </h3>
                {data.offeredRides.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No rides published yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {data.offeredRides.map((r: any) => {
                      const isFree = r.payment_mode === "no_payment" || Number(r.price_per_seat) === 0;
                      return (
                        <div
                          key={r.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs dark:border-slate-800"
                        >
                          <div>
                            <p className="font-semibold text-navy-800 dark:text-slate-100">
                              {r.origin_name} → {r.destination_name}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {formatDateTime(r.departure_at)} · {r.available_seats}/{r.total_seats} open ·{" "}
                              {isFree ? "Free" : formatINR(Number(r.price_per_seat ?? 0))}
                            </p>
                          </div>
                          <StatusPill status={r.status} />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        <div className="flex justify-end border-t border-slate-200 bg-slate-50 px-5 py-3 dark:border-slate-800 dark:bg-slate-800/60">
          <button type="button" onClick={onClose} className="btn-outline py-1.5 text-xs">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
