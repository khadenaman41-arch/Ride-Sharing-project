import { Fragment, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, ChevronDown, ChevronUp, Users } from "lucide-react";
import { cancelRide, getAdminRides } from "../../services/api";
import { useToast } from "../../app/providers/ToastProvider";
import { AdminMemberModal, type SelectedMember } from "../../components/admin/AdminMemberModal";
import { CardSkeleton, StatusPill } from "../../components/shared/StatusUI";
import { formatDateTime, formatINR, getErrorMessage } from "../../lib/utils";

type RideFilter = "all" | "active" | "fully_booked" | "completed" | "cancelled" | "draft";
const VALID_RIDE_FILTERS: RideFilter[] = ["all", "active", "fully_booked", "completed", "cancelled", "draft"];

export function AdminRidesPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialStatus = searchParams.get("status") as RideFilter | null;
  const [statusFilter, setStatusFilter] = useState<RideFilter>(
    initialStatus && VALID_RIDE_FILTERS.includes(initialStatus) ? initialStatus : "all",
  );
  const [search, setSearch] = useState(searchParams.get("q") ?? "");
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [expandedRideId, setExpandedRideId] = useState<string | null>(null);
  const [selectedMember, setSelectedMember] = useState<SelectedMember | null>(null);

  const handleStatusChange = (st: RideFilter) => {
    setStatusFilter(st);
    const next = new URLSearchParams(searchParams);
    if (st === "all") next.delete("status");
    else next.set("status", st);
    setSearchParams(next, { replace: true });
  };

  const { data: rides = [], isLoading } = useQuery({
    queryKey: ["admin-rides"],
    queryFn: getAdminRides,
  });

  const cancelMut = useMutation({
    mutationFn: (rideId: string) => cancelRide(rideId, "Cancelled by platform administration"),
    onSuccess: () => {
      setConfirmCancelId(null);
      toast({ variant: "info", title: "Ride cancelled" });
      qc.invalidateQueries({ queryKey: ["admin-rides"] });
    },
    onError: (err) => toast({ variant: "error", title: "Failed", description: getErrorMessage(err) }),
  });

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: rides.length };
    for (const r of rides as any[]) {
      map[r.status] = (map[r.status] ?? 0) + 1;
    }
    return map;
  }, [rides]);

  const filteredRides = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (rides as any[]).filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (!q) return true;
      const fields = [
        r.origin_name,
        r.destination_name,
        r.profiles?.full_name,
        r.profiles?.username,
        r.vehicles?.registration_number,
        ...(r.bookings ?? []).map((b: any) => b.passenger?.full_name),
      ];
      return fields.some((f) => String(f ?? "").toLowerCase().includes(q));
    });
  }, [rides, statusFilter, search]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-800 dark:text-slate-100">Manage Rides</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Click any driver or passenger name to inspect full details, including completed rides.
        </p>
      </div>

      {/* Filters & Search */}
      <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-wrap gap-1.5">
          {VALID_RIDE_FILTERS.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => handleStatusChange(st)}
              className={
                statusFilter === st
                  ? "rounded-full bg-navy-700 px-3 py-1.5 text-xs font-semibold capitalize text-white dark:bg-navy-500"
                  : "rounded-full border border-slate-200 px-3 py-1.5 text-xs font-medium capitalize text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
              }
            >
              {st.replace(/_/g, " ")} ({counts[st] ?? 0})
            </button>
          ))}
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search route, plate, driver, passenger..."
          className="input-field max-w-xs"
        />
      </div>

      {isLoading ? (
        <CardSkeleton count={4} />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3">Route &amp; Vehicle</th>
                <th className="px-4 py-3">Driver</th>
                <th className="px-4 py-3">Passengers</th>
                <th className="px-4 py-3">Departure</th>
                <th className="px-4 py-3">Seats / Fare</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredRides.map((r: any) => {
                const driver = r.profiles;
                const vehicle = r.vehicles;
                const bookings = (r.bookings ?? []) as any[];
                const completedBookings = bookings.filter((b) => b.status === "completed");
                const isExpanded = expandedRideId === r.id;
                const showDetails = isExpanded || (r.status === "completed" && completedBookings.length > 0);
                const isFree = r.payment_mode === "no_payment" || Number(r.price_per_seat) === 0;

                return (
                  <Fragment key={r.id}>
                    <tr className="align-top">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-navy-800 dark:text-slate-100">
                          {r.origin_name} → {r.destination_name}
                        </p>
                        {vehicle?.registration_number && (
                          <p className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                            {vehicle.registration_number} · {String(vehicle.vehicle_type ?? "").toUpperCase()}
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-3 text-xs">
                        {driver?.id ? (
                          <button
                            type="button"
                            onClick={() => setSelectedMember({ id: driver.id, label: "Driver" })}
                            className="text-left font-semibold text-navy-700 underline-offset-2 hover:underline dark:text-emerald-400"
                          >
                            {driver.full_name ?? "Provider"}
                          </button>
                        ) : (
                          <span className="font-semibold text-slate-700 dark:text-slate-300">
                            {driver?.full_name ?? "Provider"}
                          </span>
                        )}
                        {driver?.username && (
                          <p className="font-mono text-[11px] text-slate-500">@{driver.username}</p>
                        )}
                        {driver?.phone && (
                          <p className="text-[11px] text-slate-500">{driver.phone}</p>
                        )}
                      </td>

                      <td className="px-4 py-3 text-xs">
                        {bookings.length === 0 ? (
                          <span className="text-slate-400">No bookings</span>
                        ) : (
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {bookings.slice(0, 2).map((b) => (
                                <button
                                  key={b.id}
                                  type="button"
                                  onClick={() =>
                                    b.passenger?.id &&
                                    setSelectedMember({ id: b.passenger.id, label: "Passenger" })
                                  }
                                  className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-navy-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-emerald-400 dark:hover:bg-slate-700"
                                >
                                  {b.status === "completed" && (
                                    <CheckCircle2 className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                                  )}
                                  <span className="underline-offset-2 hover:underline">
                                    {b.passenger?.full_name ?? "Passenger"}
                                  </span>
                                </button>
                              ))}
                            </div>
                            <button
                              type="button"
                              onClick={() => setExpandedRideId(isExpanded ? null : r.id)}
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-navy-700 dark:text-slate-400 dark:hover:text-slate-200"
                            >
                              <Users className="h-3 w-3" />
                              {bookings.length} passenger{bookings.length > 1 ? "s" : ""}
                              {completedBookings.length > 0 && (
                                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                                  ({completedBookings.length} completed)
                                </span>
                              )}
                              {isExpanded ? (
                                <ChevronUp className="h-3 w-3" />
                              ) : (
                                <ChevronDown className="h-3 w-3" />
                              )}
                            </button>
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                        {formatDateTime(r.departure_at)}
                      </td>

                      <td className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300">
                        {r.available_seats}/{r.total_seats} ·{" "}
                        {isFree ? "Free" : formatINR(r.price_per_seat)}
                      </td>

                      <td className="px-4 py-3">
                        <StatusPill status={r.status} />
                      </td>

                      <td className="px-4 py-3">
                        {["draft", "active", "fully_booked"].includes(r.status) &&
                          (confirmCancelId === r.id ? (
                            <div className="flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2 py-1 text-xs dark:border-red-900 dark:bg-red-950/60">
                              <span className="font-medium text-red-700 dark:text-red-300">Cancel?</span>
                              <button
                                type="button"
                                disabled={cancelMut.isPending}
                                onClick={() => cancelMut.mutate(r.id)}
                                className="font-semibold text-red-700 underline dark:text-red-300"
                              >
                                Yes
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmCancelId(null)}
                                className="text-slate-600 underline dark:text-slate-300"
                              >
                                No
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmCancelId(r.id)}
                              className="btn-outline py-1 text-xs text-red-600 dark:text-red-400"
                            >
                              Cancel
                            </button>
                          ))}
                      </td>
                    </tr>

                    {showDetails && bookings.length > 0 && (
                      <tr className="bg-slate-50/70 dark:bg-slate-800/30">
                        <td colSpan={7} className="px-4 py-3">
                          <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                            {r.status === "completed"
                              ? "Passengers who travelled / completed this ride"
                              : "Passenger details"}
                          </p>
                          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                            {bookings.map((b) => {
                              const p = b.passenger;
                              const bFree = isFree || Number(b.total_amount) === 0;
                              return (
                                <div
                                  key={b.id}
                                  className="rounded-xl border border-slate-200 bg-white p-3 text-xs dark:border-slate-700 dark:bg-slate-900"
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                      {p?.id ? (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setSelectedMember({ id: p.id, label: "Passenger" })
                                          }
                                          className="truncate text-left font-bold text-navy-700 underline-offset-2 hover:underline dark:text-emerald-400"
                                        >
                                          {p.full_name ?? "Passenger"}
                                        </button>
                                      ) : (
                                        <p className="font-bold text-slate-800 dark:text-slate-100">
                                          {p?.full_name ?? "Passenger"}
                                        </p>
                                      )}
                                      {p?.username && (
                                        <p className="font-mono text-[10px] text-slate-500">
                                          @{p.username}
                                        </p>
                                      )}
                                    </div>
                                    <StatusPill status={b.status} />
                                  </div>
                                  <p className="mt-1.5 text-[11px] text-slate-600 dark:text-slate-400">
                                    {p?.phone ?? p?.email ?? "No contact"} · {b.seats_requested} seat(s) ·{" "}
                                    {bFree ? "Free" : formatINR(Number(b.total_amount ?? 0))}
                                  </p>
                                  {b.completed_at && (
                                    <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                                      <CheckCircle2 className="h-3 w-3" /> Completed:{" "}
                                      {formatDateTime(b.completed_at)}
                                    </p>
                                  )}
                                  {b.cancelled_at && (
                                    <p className="mt-1 text-[11px] text-red-600 dark:text-red-400">
                                      Cancelled: {formatDateTime(b.cancelled_at)}
                                      {b.cancellation_reason ? ` (${b.cancellation_reason})` : ""}
                                    </p>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <AdminMemberModal
        member={selectedMember}
        onClose={() => setSelectedMember(null)}
        onSelectMember={setSelectedMember}
      />
    </div>
  );
}
