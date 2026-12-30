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
    { label: "Total Users", value: stats.total_users, icon: <Users className="h-5 w-5 text-navy-700" />, to: "/admin/users" },
    { label: "Active Providers", value: stats.active_providers, icon: <ShieldCheck className="h-5 w-5 text-emerald-600" />, to: "/admin/users" },
    { label: "Total Rides", value: stats.total_rides, icon: <Car className="h-5 w-5 text-navy-700" />, to: "/admin/rides" },
    { label: "Active Rides", value: stats.active_rides, icon: <Car className="h-5 w-5 text-emerald-600" />, to: "/admin/rides" },
    { label: "Completed Rides", value: stats.completed_rides, icon: <CheckSquare className="h-5 w-5 text-navy-700" />, to: "/admin/rides" },
    { label: "Cancelled Rides", value: stats.cancelled_rides, icon: <AlertTriangle className="h-5 w-5 text-accent-500" />, to: "/admin/rides" },
    { label: "Pending Verifications", value: stats.pending_verifications, icon: <CheckSquare className="h-5 w-5 text-amber-600" />, to: "/admin/verification" },
    { label: "Total Bookings", value: stats.total_bookings, icon: <Ticket className="h-5 w-5 text-emerald-600" />, to: "/admin/bookings" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-800">Admin Operations Console</h1>
          <p className="text-sm text-slate-600">
            Platform metrics, verification queue, and safety moderation.
          </p>
        </div>
        <Link to="/admin/analytics" className="btn-primary">
          <BarChart3 className="h-4 w-4" /> View Analytics
        </Link>
      </div>

      {(stats.active_sos_alerts > 0 || stats.open_reports > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          <div>
            <strong>Attention Needed:</strong> {stats.active_sos_alerts} active SOS alert(s) and{" "}
            {stats.open_reports} open report(s).
          </div>
          <Link to="/admin/reports" className="rounded-xl bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white">
            Open Safety Queue
          </Link>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <Link key={c.label} to={c.to} className="card p-5 transition hover:border-navy-300">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase text-slate-500">{c.label}</span>
              {c.icon}
            </div>
            <p className="mt-2 text-3xl font-extrabold text-navy-800">{c.value}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
