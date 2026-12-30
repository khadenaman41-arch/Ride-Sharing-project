import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, BarChart3, Car, CheckSquare, ShieldCheck, Ticket, Users } from "lucide-react";
import { getAdminDashboardStats } from "../../services/api";
import { CardSkeleton, ErrorState } from "../../components/shared/StatusUI";
import { getErrorMessage } from "../../lib/utils";

export function AdminDashboardPage() {
  const { data: stats, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["admin-stats"],
    queryFn: getAdminDashboardStats,
  });

  if (isLoading) return <CardSkeleton count={4} />;
  if (isError || !stats) return <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />;

  const cards = [
    { label: "Total users", value: stats.total_users, icon: <Users className="h-4 w-4 stroke-[1.5]" />, to: "/admin/users" },
    { label: "Active providers", value: stats.active_providers, icon: <ShieldCheck className="h-4 w-4 stroke-[1.5]" />, to: "/admin/users" },
    { label: "Total rides", value: stats.total_rides, icon: <Car className="h-4 w-4 stroke-[1.5]" />, to: "/admin/rides" },
    { label: "Active rides", value: stats.active_rides, icon: <Car className="h-4 w-4 stroke-[1.5]" />, to: "/admin/rides" },
    { label: "Completed rides", value: stats.completed_rides, icon: <CheckSquare className="h-4 w-4 stroke-[1.5]" />, to: "/admin/rides" },
    { label: "Cancelled rides", value: stats.cancelled_rides, icon: <AlertTriangle className="h-4 w-4 stroke-[1.5]" />, to: "/admin/rides" },
    { label: "Pending verifications", value: stats.pending_verifications, icon: <CheckSquare className="h-4 w-4 stroke-[1.5]" />, to: "/admin/verification" },
    { label: "Total bookings", value: stats.total_bookings, icon: <Ticket className="h-4 w-4 stroke-[1.5]" />, to: "/admin/bookings" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-medium text-slate-900 dark:text-slate-100">Admin operations</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Platform metrics, verification queue, and safety moderation.
          </p>
        </div>
        <Link to="/admin/analytics" className="btn-primary">
          <BarChart3 className="h-4 w-4 stroke-[1.5]" /> View analytics
        </Link>
      </div>

      {(stats.active_sos_alerts > 0 || stats.open_reports > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-red-200 bg-red-50/70 p-4 text-sm text-red-900 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
          <div className="tabular">
            <strong className="font-medium">Attention required:</strong> {stats.active_sos_alerts} active SOS alert(s) and{" "}
            {stats.open_reports} open report(s).
          </div>
          <Link to="/admin/reports" className="rounded-[8px] bg-red-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-red-700">
            Open safety queue
          </Link>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <Link
            key={c.label}
            to={c.to}
            className="card p-5 transition-colors duration-150 ease-calm hover:border-slate-900/20 dark:hover:border-slate-700"
          >
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
              <span className="text-xs font-medium">{c.label}</span>
              {c.icon}
            </div>
            <p className="mt-3 font-mono text-[28px] font-medium leading-none text-slate-900 tabular dark:text-slate-100">
              {c.value}
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
}
