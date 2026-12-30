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
        <h1 className="text-2xl font-medium text-slate-900 dark:text-slate-100">Platform analytics</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">14-day ride publishing and booking activity.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Ride completion rate</p>
          <p className="mt-2 font-mono text-[28px] font-medium leading-none text-emerald-700 tabular dark:text-emerald-400">
            {completionRate}%
          </p>
        </div>
        <div className="card p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Pending profile checks</p>
          <p className="mt-2 font-mono text-[28px] font-medium leading-none text-slate-900 tabular dark:text-slate-100">
            {stats.pending_profile_verifications}
          </p>
        </div>
        <div className="card p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Pending vehicle checks</p>
          <p className="mt-2 font-mono text-[28px] font-medium leading-none text-slate-900 tabular dark:text-slate-100">
            {stats.pending_vehicle_verifications}
          </p>
        </div>
      </div>

      <div className="card p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-medium text-slate-900 dark:text-slate-100">14-day rides and bookings</h2>
          <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[2px] bg-slate-300 dark:bg-slate-600" /> Rides published
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[2px] bg-navy-700 dark:bg-navy-400" /> Bookings
            </span>
          </div>
        </div>

        <div className="mt-6 border-b border-slate-900/[0.06] pb-2 dark:border-slate-800">
          <div className="flex h-64 items-end gap-2 overflow-x-auto bg-[linear-gradient(to_bottom,rgba(15,23,42,0.05)_1px,transparent_1px)] bg-[length:100%_25%] pt-4 dark:bg-[linear-gradient(to_bottom,rgba(148,163,184,0.08)_1px,transparent_1px)]">
            {stats.daily_trends.map((d) => (
              <div key={d.date} className="flex min-w-[38px] flex-1 flex-col items-center gap-1.5">
                <div className="flex h-52 w-full items-end justify-center gap-1">
                  <div
                    className="w-3 rounded-t-[3px] bg-slate-300 transition-[height] duration-300 ease-calm dark:bg-slate-600"
                    style={{ height: `${Math.max(4, (d.rides / maxDaily) * 100)}%` }}
                    title={`${d.date}: ${d.rides} rides`}
                  />
                  <div
                    className="w-3 rounded-t-[3px] bg-navy-700 transition-[height] duration-300 ease-calm dark:bg-navy-400"
                    style={{ height: `${Math.max(4, (d.bookings / maxDaily) * 100)}%` }}
                    title={`${d.date}: ${d.bookings} bookings`}
                  />
                </div>
                <span className="font-mono text-[11px] text-slate-500 tabular dark:text-slate-400">{d.date.slice(5)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
