import { useQuery } from "@tanstack/react-query";
import { getAdminBookings } from "../../services/api";
import { CardSkeleton, StatusPill } from "../../components/shared/StatusUI";
import { formatDateTime, formatINR } from "../../lib/utils";

export function AdminBookingsPage() {
  const { data: bookings = [], isLoading } = useQuery({
    queryKey: ["admin-bookings"],
    queryFn: getAdminBookings,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-800 dark:text-slate-100">Manage Bookings</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">Audit booking allocations, cancellations, and trip completions.</p>
      </div>

      {isLoading ? (
        <CardSkeleton count={4} />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3">Ride</th>
                <th className="px-4 py-3">Seats</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {bookings.map((b: any) => (
                <tr key={b.id}>
                  <td className="px-4 py-3 font-semibold text-navy-800 dark:text-slate-100">
                    {b.rides?.origin_name} → {b.rides?.destination_name}
                  </td>
                  <td className="px-4 py-3 text-slate-700 dark:text-slate-300">{b.seats_requested}</td>
                  <td className="px-4 py-3 text-slate-700 dark:text-slate-300">{formatINR(b.total_amount)}</td>
                  <td className="px-4 py-3"><StatusPill status={b.status} /></td>
                  <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">{formatDateTime(b.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
