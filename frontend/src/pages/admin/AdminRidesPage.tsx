import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { cancelRide, getAdminRides } from "../../services/api";
import { useToast } from "../../app/providers/ToastProvider";
import { CardSkeleton, StatusPill } from "../../components/shared/StatusUI";
import { formatDateTime, formatINR, getErrorMessage } from "../../lib/utils";

export function AdminRidesPage() {
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data: rides = [], isLoading } = useQuery({
    queryKey: ["admin-rides"],
    queryFn: getAdminRides,
  });

  const cancelMut = useMutation({
    mutationFn: (rideId: string) => cancelRide(rideId, "Cancelled by platform administration"),
    onSuccess: () => {
      toast({ variant: "info", title: "Ride cancelled" });
      qc.invalidateQueries({ queryKey: ["admin-rides"] });
    },
    onError: (err) => toast({ variant: "error", title: "Failed", description: getErrorMessage(err) }),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-800 dark:text-slate-100">Manage Rides</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">Monitor published intercity journeys across the platform.</p>
      </div>

      {isLoading ? (
        <CardSkeleton count={4} />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3">Route</th>
                <th className="px-4 py-3">Provider</th>
                <th className="px-4 py-3">Departure</th>
                <th className="px-4 py-3">Seats / Fare</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {rides.map((r: any) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-semibold text-navy-800 dark:text-slate-100">
                    {r.origin_name} → {r.destination_name}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                    {r.profiles?.full_name ?? "Provider"}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">{formatDateTime(r.departure_at)}</td>
                  <td className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300">
                    {r.available_seats}/{r.total_seats} · {formatINR(r.price_per_seat)}
                  </td>
                  <td className="px-4 py-3"><StatusPill status={r.status} /></td>
                  <td className="px-4 py-3">
                    {["draft", "active", "fully_booked"].includes(r.status) && (
                      <button
                        type="button"
                        onClick={() => cancelMut.mutate(r.id)}
                        className="btn-outline py-1 text-xs text-red-600 dark:text-red-400"
                      >
                        Cancel
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
