import { useQuery } from "@tanstack/react-query";
import { getAdminDashboardStats } from "../../services/api";
import { CardSkeleton, ErrorState } from "../../components/shared/StatusUI";
import { getErrorMessage } from "../../lib/utils";

export function AdminAnalyticsPage() {
  const { data: stats, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["admin-stats"],
    queryFn: getAdminDashboardStats,
  });

  if (isLoading) return <CardSkeleton count={3} />;
  if (isError || !stats) return <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />;

  const maxDaily = Math.max(
    1,
    ...stats.daily_trends.map((d) => Math.max(d.rides, d.bookings)),
  );

  const completionRate =
    stats.total_rides > 0 ? Math.round((stats.completed_rides / stats.total_rides) * 100) : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-800">Platform Analytics</h1>
        <p className="text-sm text-slate-600">14-day ride publishing & booking activity trends.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card p-5">
          <p className="text-xs font-semibold uppercase text-slate-500">Ride Completion Rate</p>
          <p className="mt-2 text-3xl font-extrabold text-emerald-600">{completionRate}%</p>
        </div>
        <div className="card p-5">
          <p className="text-xs font-semibold uppercase text-slate-500">Pending Profile Checks</p>
          <p className="mt-2 text-3xl font-extrabold text-navy-800">{stats.pending_profile_verifications}</p>
        </div>
        <div className="card p-5">
          <p className="text-xs font-semibold uppercase text-slate-500">Pending Vehicle Checks</p>
          <p className="mt-2 text-3xl font-extrabold text-accent-500">{stats.pending_vehicle_verifications}</p>
        </div>
      </div>

      <div className="card p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-navy-800">14-Day Rides & Bookings Trend</h2>
          <div className="flex items-center gap-4 text-xs font-semibold">
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded bg-navy-700" /> Rides
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded bg-emerald-500" /> Bookings
            </span>
          </div>
        </div>

        <div className="mt-6 flex h-56 items-end gap-2 overflow-x-auto pt-4">
          {stats.daily_trends.map((d) => (
            <div key={d.date} className="flex min-w-[38px] flex-1 flex-col items-center gap-1">
              <div className="flex h-40 w-full items-end justify-center gap-1">
                <div
                  className="w-3 rounded-t bg-navy-700 transition-all"
                  style={{ height: `${Math.max(4, (d.rides / maxDaily) * 100)}%` }}
                  title={`${d.date}: ${d.rides} rides`}
                />
                <div
                  className="w-3 rounded-t bg-emerald-500 transition-all"
                  style={{ height: `${Math.max(4, (d.bookings / maxDaily) * 100)}%` }}
                  title={`${d.date}: ${d.bookings} bookings`}
                />
              </div>
              <span className="text-[10px] text-slate-500">{d.date.slice(5)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
