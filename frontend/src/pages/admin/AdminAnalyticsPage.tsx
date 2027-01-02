import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { getAdminDashboardInsights } from "../../services/api";
import { CardSkeleton, ErrorState } from "../../components/shared/StatusUI";
import { getErrorMessage } from "../../lib/utils";

function AnalyticsTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg dark:border-slate-700 dark:bg-slate-900">
      {label && <p className="mb-1 font-semibold text-slate-800 dark:text-slate-100">{label}</p>}
      {payload.map((entry: any) => (
        <p key={entry.name} className="flex items-center justify-between gap-4 py-0.5 text-slate-600 dark:text-slate-300">
          <span>{entry.name}</span>
          <strong className="font-mono text-slate-900 dark:text-slate-100">{entry.value}</strong>
        </p>
      ))}
    </div>
  );
}

export function AdminAnalyticsPage() {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["admin-dashboard-insights"],
    queryFn: getAdminDashboardInsights,
  });

  const computed = useMemo(() => {
    if (!data) return null;
    const { stats, rides, bookings, profiles } = data;

    const completionRate =
      stats.total_rides > 0 ? Math.round((stats.completed_rides / stats.total_rides) * 100) : 0;
    const cancelRate =
      stats.total_rides > 0 ? Math.round((stats.cancelled_rides / stats.total_rides) * 100) : 0;

    // 14-day bars
    const trendData = stats.daily_trends.map((d) => ({
      date: d.date.slice(5),
      Rides: d.rides,
      Bookings: d.bookings,
    }));

    // City distribution
    const cityCounts = new Map<string, number>();
    for (const u of profiles) {
      const city = u.city?.trim() || "Unknown";
      cityCounts.set(city, (cityCounts.get(city) ?? 0) + 1);
    }
    const topCities = [...cityCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([name, Users]) => ({ name, Users }));

    // Payment mode split
    const freeCount = rides.filter((r) => r.payment_mode === "no_payment" || Number(r.price_per_seat) === 0).length;
    const paidCount = Math.max(0, rides.length - freeCount);
    const paymentMix = [
      { name: "Free (No Payment)", value: freeCount, color: "#059669" },
      { name: "Expense Share", value: paidCount, color: "#0F2942" },
    ].filter((i) => i.value > 0);

    // Booking conversion funnel
    const accepted = bookings.filter((b) => ["accepted", "completed"].includes(b.status) || b.accepted_at).length;
    const completed = bookings.filter((b) => b.status === "completed").length;
    const cancelled = bookings.filter((b) => b.status === "cancelled").length;
    const funnel = [
      { stage: "Total Requests", Count: bookings.length, color: "#2C5682" },
      { stage: "Accepted", Count: accepted, color: "#059669" },
      { stage: "Completed", Count: completed, color: "#0F2942" },
      { stage: "Cancelled", Count: cancelled, color: "#E11D48" },
    ];

    return {
      stats,
      completionRate,
      cancelRate,
      trendData,
      topCities,
      paymentMix,
      funnel,
    };
  }, [data]);

  if (isLoading) return <CardSkeleton count={4} />;
  if (isError || !computed) {
    return <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />;
  }

  const { stats, completionRate, cancelRate, trendData, topCities, paymentMix, funnel } = computed;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-800 dark:text-slate-100">Platform Analytics</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Deep-dive trends, conversion funnel, payment split, and member cities.
          </p>
        </div>
        <Link to="/admin/bookings" className="btn-secondary py-2 text-xs">
          <Download className="h-4 w-4" /> Export Excel / PDF
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link to="/admin/rides?status=completed" className="card p-5 hover:border-emerald-300">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Ride completion rate</p>
          <p className="mt-2 font-mono text-[28px] font-bold leading-none text-emerald-700 tabular dark:text-emerald-400">
            {completionRate}%
          </p>
        </Link>
        <Link to="/admin/rides?status=cancelled" className="card p-5 hover:border-rose-300">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Ride cancel rate</p>
          <p className="mt-2 font-mono text-[28px] font-bold leading-none text-rose-600 tabular dark:text-rose-400">
            {cancelRate}%
          </p>
        </Link>
        <Link to="/admin/verification" className="card p-5 hover:border-amber-300">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Pending profile checks</p>
          <p className="mt-2 font-mono text-[28px] font-bold leading-none text-navy-800 tabular dark:text-slate-100">
            {stats.pending_profile_verifications}
          </p>
        </Link>
        <Link to="/admin/verification" className="card p-5 hover:border-amber-300">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Pending vehicle checks</p>
          <p className="mt-2 font-mono text-[28px] font-bold leading-none text-navy-800 tabular dark:text-slate-100">
            {stats.pending_vehicle_verifications}
          </p>
        </Link>
      </div>

      {/* 14-day grouped bar chart */}
      <div className="card p-6">
        <h2 className="text-base font-semibold text-navy-800 dark:text-slate-100">
          14-Day Rides &amp; Bookings
        </h2>
        <div className="mt-4 h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={trendData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" vertical={false} />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#64748B" }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748B" }} axisLine={false} tickLine={false} />
              <Tooltip content={<AnalyticsTooltip />} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="Rides" fill="#0F2942" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Bookings" fill="#059669" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="card p-5 lg:col-span-4">
          <h3 className="text-sm font-semibold text-navy-800 dark:text-slate-100">
            Payment Mode Split
          </h3>
          {paymentMix.length === 0 ? (
            <p className="py-16 text-center text-xs text-slate-400">No rides yet</p>
          ) : (
            <div className="mt-3 h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={paymentMix}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={76}
                    paddingAngle={3}
                  >
                    {paymentMix.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<AnalyticsTooltip />} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card p-5 lg:col-span-4">
          <h3 className="text-sm font-semibold text-navy-800 dark:text-slate-100">
            Booking Conversion Funnel
          </h3>
          <div className="mt-3 h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={funnel} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" vertical={false} />
                <XAxis dataKey="stage" tick={{ fontSize: 10, fill: "#64748B" }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748B" }} axisLine={false} tickLine={false} />
                <Tooltip content={<AnalyticsTooltip />} />
                <Bar dataKey="Count" radius={[5, 5, 0, 0]} barSize={28}>
                  {funnel.map((entry) => (
                    <Cell key={entry.stage} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5 lg:col-span-4">
          <h3 className="text-sm font-semibold text-navy-800 dark:text-slate-100">
            Top Member Cities
          </h3>
          <div className="mt-3 h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topCities} layout="vertical" margin={{ top: 4, right: 16, left: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: "#64748B" }} />
                <YAxis type="category" dataKey="name" width={85} tick={{ fontSize: 11, fill: "#475569" }} />
                <Tooltip content={<AnalyticsTooltip />} />
                <Bar dataKey="Users" fill="#EA580C" radius={[0, 4, 4, 0]} barSize={16} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
