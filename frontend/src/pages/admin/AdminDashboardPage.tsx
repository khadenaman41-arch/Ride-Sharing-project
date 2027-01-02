import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  Car,
  CheckCircle2,
  CheckSquare,
  Download,
  RefreshCw,
  Route,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Ticket,
  TrendingUp,
  Users,
  XCircle,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { getAdminDashboardInsights } from "../../services/api";
import { AdminMemberModal, type SelectedMember } from "../../components/admin/AdminMemberModal";
import { CardSkeleton, ErrorState, StatusPill } from "../../components/shared/StatusUI";
import { cn, formatDateTime, formatINR, getErrorMessage } from "../../lib/utils";

type RangeKey = "7d" | "14d" | "30d" | "all";
type TrendMode = "volume" | "cancels";
type LeaderTab = "drivers" | "passengers";

const STATUS_COLORS: Record<string, string> = {
  active: "#059669",
  accepted: "#059669",
  completed: "#0F2942",
  verified: "#059669",
  fully_booked: "#2C5682",
  pending: "#D97706",
  unverified: "#64748B",
  draft: "#94A3B8",
  cancelled: "#E11D48",
  rejected: "#EA580C",
  suspended: "#9F1239",
};

const VEHICLE_COLORS = {
  car: "#0F2942",
  bike: "#EA580C",
};

function shortDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function shortDateLabel(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00`);
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
}

function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-xl border border-slate-200 bg-white/95 px-3 py-2 text-xs shadow-lg backdrop-blur dark:border-slate-700 dark:bg-slate-900/95">
      {label && (
        <p className="mb-1 font-semibold text-slate-800 dark:text-slate-100">{label}</p>
      )}
      {payload.map((entry: any) => (
        <div key={entry.name} className="flex items-center justify-between gap-4 py-0.5">
          <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: entry.color || entry.payload?.color }}
            />
            {entry.name}
          </span>
          <span className="font-mono font-bold text-slate-900 tabular dark:text-slate-100">
            {entry.value}
          </span>
        </div>
      ))}
    </div>
  );
}

function DonutCard({
  title,
  subtitle,
  data,
  centerValue,
  centerLabel,
  onSliceClick,
}: {
  title: string;
  subtitle: string;
  data: Array<{ key: string; name: string; value: number; color: string }>;
  centerValue: number;
  centerLabel: string;
  onSliceClick?: (key: string) => void;
}) {
  const nonZero = data.filter((d) => d.value > 0);
  const total = nonZero.reduce((sum, d) => sum + d.value, 0);

  return (
    <div className="card flex h-full flex-col p-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-navy-800 dark:text-slate-100">{title}</h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">{subtitle}</p>
        </div>
        {onSliceClick && (
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
            Clickable
          </span>
        )}
      </div>

      {total === 0 ? (
        <div className="flex flex-1 items-center justify-center py-10 text-xs text-slate-400">
          No data recorded yet
        </div>
      ) : (
        <div className="mt-3 flex flex-1 flex-col items-center gap-3">
          <div className="relative h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={nonZero}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={76}
                  paddingAngle={2.5}
                  stroke="none"
                  className={onSliceClick ? "cursor-pointer outline-none" : "outline-none"}
                  onClick={(entry) => {
                    const key = (entry as { key?: string } | undefined)?.key;
                    if (key) onSliceClick?.(String(key));
                  }}
                >
                  {nonZero.map((d) => (
                    <Cell key={d.key} fill={d.color} />
                  ))}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono text-2xl font-bold text-navy-800 tabular dark:text-slate-100">
                {centerValue}
              </span>
              <span className="text-[10px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                {centerLabel}
              </span>
            </div>
          </div>

          <div className="grid w-full grid-cols-2 gap-1.5">
            {nonZero.map((d) => {
              const pct = total > 0 ? Math.round((d.value / total) * 100) : 0;
              return (
                <button
                  key={d.key}
                  type="button"
                  onClick={() => onSliceClick?.(d.key)}
                  className={cn(
                    "flex items-center justify-between gap-2 rounded-lg border border-slate-100 px-2.5 py-1.5 text-left text-[11px] transition dark:border-slate-800",
                    onSliceClick
                      ? "hover:border-navy-200 hover:bg-slate-50 dark:hover:border-slate-700 dark:hover:bg-slate-800/70"
                      : "cursor-default",
                  )}
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: d.color }}
                    />
                    <span className="truncate font-medium text-slate-700 dark:text-slate-300">
                      {d.name}
                    </span>
                  </span>
                  <span className="shrink-0 font-mono font-semibold text-slate-900 tabular dark:text-slate-100">
                    {d.value} <span className="text-[10px] text-slate-400">({pct}%)</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminDashboardPage() {
  const navigate = useNavigate();
  const [range, setRange] = useState<RangeKey>("14d");
  const [trendMode, setTrendMode] = useState<TrendMode>("volume");
  const [leaderTab, setLeaderTab] = useState<LeaderTab>("drivers");
  const [selectedMember, setSelectedMember] = useState<SelectedMember | null>(null);

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ["admin-dashboard-insights"],
    queryFn: getAdminDashboardInsights,
    refetchInterval: 60_000,
  });

  const analytics = useMemo(() => {
    if (!data) return null;

    const now = new Date();
    const daysCount = range === "7d" ? 7 : range === "14d" ? 14 : range === "30d" ? 30 : 0;
    const cutoffMs = daysCount > 0 ? now.getTime() - daysCount * 24 * 60 * 60 * 1000 : 0;

    const inRange = (iso?: string | null) => {
      if (!cutoffMs || !iso) return true;
      return new Date(iso).getTime() >= cutoffMs;
    };

    const filteredRides = data.rides.filter((r) => inRange(r.created_at));
    const filteredBookings = data.bookings.filter((b) => inRange(b.created_at));
    const filteredUsers = data.profiles.filter((u) => inRange(u.created_at));

    // Ride status counts
    const rideStatusMap: Record<string, number> = {};
    let totalSeats = 0;
    let bookedSeats = 0;
    let freeRides = 0;
    let paidRides = 0;
    let womenFriendlyRides = 0;
    let carRides = 0;
    let bikeRides = 0;
    const routeMap = new Map<string, { route: string; origin: string; rides: number; bookings: number }>();

    for (const r of filteredRides) {
      rideStatusMap[r.status] = (rideStatusMap[r.status] ?? 0) + 1;
      totalSeats += Number(r.total_seats ?? 0);
      bookedSeats += Math.max(0, Number(r.total_seats ?? 0) - Number(r.available_seats ?? 0));

      if (r.payment_mode === "no_payment" || Number(r.price_per_seat) === 0) freeRides += 1;
      else paidRides += 1;
      if (r.ride_type === "women_friendly") womenFriendlyRides += 1;
      if (r.vehicles?.vehicle_type === "bike") bikeRides += 1;
      else carRides += 1;

      const key = `${r.origin_name} → ${r.destination_name}`;
      const existing = routeMap.get(key) ?? {
        route: key,
        origin: r.origin_name,
        rides: 0,
        bookings: 0,
      };
      existing.rides += 1;
      routeMap.set(key, existing);
    }

    // Booking status counts
    const bookingStatusMap: Record<string, number> = {};
    let acceptedOrCompleted = 0;
    let totalRevenueValue = 0;
    for (const b of filteredBookings) {
      bookingStatusMap[b.status] = (bookingStatusMap[b.status] ?? 0) + 1;
      if (b.accepted_at || b.status === "accepted" || b.status === "completed") {
        acceptedOrCompleted += 1;
      }
      if (["accepted", "completed"].includes(b.status)) {
        totalRevenueValue += Number(b.total_amount ?? 0);
      }
      const origin = b.rides?.origin_name;
      const dest = b.rides?.destination_name;
      if (origin && dest) {
        const key = `${origin} → ${dest}`;
        const existing = routeMap.get(key) ?? { route: key, origin, rides: 0, bookings: 0 };
        existing.bookings += 1;
        routeMap.set(key, existing);
      }
    }

    // Trend series
    const trendDays = daysCount > 0 ? daysCount : 30;
    const trendMap = new Map<string, { date: string; label: string; Rides: number; Bookings: number; Cancelled: number }>();
    for (let i = trendDays - 1; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const key = shortDateKey(d);
      trendMap.set(key, {
        date: key,
        label: shortDateLabel(key),
        Rides: 0,
        Bookings: 0,
        Cancelled: 0,
      });
    }
    for (const r of data.rides) {
      const key = String(r.created_at ?? "").slice(0, 10);
      const slot = trendMap.get(key);
      if (slot) {
        slot.Rides += 1;
        if (r.status === "cancelled") slot.Cancelled += 1;
      }
    }
    for (const b of data.bookings) {
      const key = String(b.created_at ?? "").slice(0, 10);
      const slot = trendMap.get(key);
      if (slot) {
        slot.Bookings += 1;
        if (b.status === "cancelled") slot.Cancelled += 1;
      }
    }

    // User verification pipeline (always all users for accurate health)
    const userPipelineMap: Record<string, number> = {
      verified: 0,
      pending: 0,
      unverified: 0,
      rejected: 0,
      suspended: 0,
    };
    for (const u of data.profiles) {
      if (u.is_suspended) userPipelineMap.suspended += 1;
      userPipelineMap[u.verification_status] = (userPipelineMap[u.verification_status] ?? 0) + 1;
    }

    const totalUsers = data.profiles.length;
    const verifiedUsers = userPipelineMap.verified;
    const pendingDocs = data.documents.filter((d) => d.verification_status === "pending").length;
    const pendingVehicles = data.vehicles.filter((v) => v.verification_status === "pending").length;

    const rideStatusData = [
      { key: "active", name: "Active", value: rideStatusMap.active ?? 0, color: STATUS_COLORS.active },
      { key: "fully_booked", name: "Full", value: rideStatusMap.fully_booked ?? 0, color: STATUS_COLORS.fully_booked },
      { key: "completed", name: "Completed", value: rideStatusMap.completed ?? 0, color: STATUS_COLORS.completed },
      { key: "cancelled", name: "Cancelled", value: rideStatusMap.cancelled ?? 0, color: STATUS_COLORS.cancelled },
      { key: "draft", name: "Draft", value: rideStatusMap.draft ?? 0, color: STATUS_COLORS.draft },
    ];

    const bookingStatusData = [
      { key: "pending", name: "Pending", value: bookingStatusMap.pending ?? 0, color: STATUS_COLORS.pending },
      { key: "accepted", name: "Accepted", value: bookingStatusMap.accepted ?? 0, color: STATUS_COLORS.accepted },
      { key: "completed", name: "Completed", value: bookingStatusMap.completed ?? 0, color: STATUS_COLORS.completed },
      { key: "cancelled", name: "Cancelled", value: bookingStatusMap.cancelled ?? 0, color: STATUS_COLORS.cancelled },
      { key: "rejected", name: "Rejected", value: bookingStatusMap.rejected ?? 0, color: STATUS_COLORS.rejected },
    ];

    const fleetData = [
      { key: "car", name: "Car Rides", value: carRides, color: VEHICLE_COLORS.car },
      { key: "bike", name: "Bike Rides", value: bikeRides, color: VEHICLE_COLORS.bike },
    ];

    const verificationPipelineData = [
      { key: "verified", name: "Verified", Count: userPipelineMap.verified, color: STATUS_COLORS.verified },
      { key: "pending", name: "Pending", Count: userPipelineMap.pending, color: STATUS_COLORS.pending },
      { key: "unverified", name: "Unverified", Count: userPipelineMap.unverified, color: STATUS_COLORS.unverified },
      { key: "rejected", name: "Rejected", Count: userPipelineMap.rejected, color: STATUS_COLORS.rejected },
      { key: "suspended", name: "Suspended", Count: userPipelineMap.suspended, color: STATUS_COLORS.suspended },
    ];

    const topRoutes = [...routeMap.values()]
      .sort((a, b) => b.rides + b.bookings - (a.rides + a.bookings))
      .slice(0, 6);

    // Top Drivers Leaderboard
    const driverStats = new Map<string, { id: string; name: string; username?: string; rides: number; completed: number; cancelled: number }>();
    for (const r of data.rides) {
      if (!r.provider?.id) continue;
      const entry = driverStats.get(r.provider.id) ?? {
        id: r.provider.id,
        name: r.provider.full_name ?? "Driver",
        username: r.provider.username,
        rides: 0,
        completed: 0,
        cancelled: 0,
      };
      entry.rides += 1;
      if (r.status === "completed") entry.completed += 1;
      if (r.status === "cancelled") entry.cancelled += 1;
      driverStats.set(r.provider.id, entry);
    }
    const topDrivers = [...driverStats.values()]
      .sort((a, b) => b.completed - a.completed || b.rides - a.rides)
      .slice(0, 6);

    // Top Passengers Leaderboard
    const passengerStats = new Map<string, { id: string; name: string; username?: string; bookings: number; completed: number; seats: number }>();
    for (const b of data.bookings) {
      if (!b.passenger?.id) continue;
      const entry = passengerStats.get(b.passenger.id) ?? {
        id: b.passenger.id,
        name: b.passenger.full_name ?? "Passenger",
        username: b.passenger.username,
        bookings: 0,
        completed: 0,
        seats: 0,
      };
      entry.bookings += 1;
      entry.seats += Number(b.seats_requested ?? 0);
      if (b.status === "completed") entry.completed += 1;
      passengerStats.set(b.passenger.id, entry);
    }
    const topPassengers = [...passengerStats.values()]
      .sort((a, b) => b.completed - a.completed || b.bookings - a.bookings)
      .slice(0, 6);

    // Rates
    const completionRate =
      filteredRides.length > 0
        ? Math.round(((rideStatusMap.completed ?? 0) / filteredRides.length) * 100)
        : 0;
    const cancelRate =
      filteredRides.length > 0
        ? Math.round(((rideStatusMap.cancelled ?? 0) / filteredRides.length) * 100)
        : 0;
    const acceptanceRate =
      filteredBookings.length > 0
        ? Math.round((acceptedOrCompleted / filteredBookings.length) * 100)
        : 0;
    const seatUtilization =
      totalSeats > 0 ? Math.round((bookedSeats / totalSeats) * 100) : 0;
    const verificationRate =
      totalUsers > 0 ? Math.round((verifiedUsers / totalUsers) * 100) : 0;
    const freePct =
      filteredRides.length > 0 ? Math.round((freeRides / filteredRides.length) * 100) : 0;
    const womenPct =
      filteredRides.length > 0 ? Math.round((womenFriendlyRides / filteredRides.length) * 100) : 0;

    return {
      stats: data.stats,
      filteredRidesCount: filteredRides.length,
      filteredBookingsCount: filteredBookings.length,
      filteredUsersCount: filteredUsers.length,
      activeRides: rideStatusMap.active ?? 0,
      completedRides: rideStatusMap.completed ?? 0,
      cancelledRides: rideStatusMap.cancelled ?? 0,
      pendingBookings: bookingStatusMap.pending ?? 0,
      freeRides,
      paidRides,
      womenFriendlyRides,
      freePct,
      womenPct,
      totalRevenueValue,
      pendingDocs,
      pendingVehicles,
      completionRate,
      cancelRate,
      acceptanceRate,
      seatUtilization,
      verificationRate,
      trendSeries: [...trendMap.values()],
      rideStatusData,
      bookingStatusData,
      fleetData,
      verificationPipelineData,
      topRoutes,
      topDrivers,
      topPassengers,
      recentBookings: data.bookings.slice(0, 6),
      recentRides: data.rides.slice(0, 5),
    };
  }, [data, range]);

  if (isLoading) return <CardSkeleton count={6} />;
  if (isError || !analytics) {
    return <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />;
  }

  const { stats } = analytics;
  const kpiCards = [
    {
      label: "Total Users",
      value: stats.total_users,
      sub: `${analytics.verificationRate}% verified · +${analytics.filteredUsersCount} in ${range.toUpperCase()}`,
      icon: Users,
      tone: "text-navy-700 bg-navy-50 dark:text-navy-200 dark:bg-navy-900/70",
      to: "/admin/users",
    },
    {
      label: "Active Drivers",
      value: stats.active_providers,
      sub: `${analytics.topDrivers.length} published rides`,
      icon: ShieldCheck,
      tone: "text-emerald-700 bg-emerald-50 dark:text-emerald-300 dark:bg-emerald-950/60",
      to: "/admin/users?status=verified",
    },
    {
      label: "Total Rides",
      value: analytics.filteredRidesCount,
      sub: `${analytics.activeRides} active · ${analytics.freeRides} free`,
      icon: Car,
      tone: "text-navy-700 bg-navy-50 dark:text-navy-200 dark:bg-navy-900/70",
      to: "/admin/rides",
    },
    {
      label: "Total Bookings",
      value: analytics.filteredBookingsCount,
      sub: `${analytics.pendingBookings} pending approval`,
      icon: Ticket,
      tone: "text-emerald-700 bg-emerald-50 dark:text-emerald-300 dark:bg-emerald-950/60",
      to: "/admin/bookings",
    },
    {
      label: "Completed Rides",
      value: analytics.completedRides,
      sub: `${analytics.completionRate}% completion rate`,
      icon: CheckCircle2,
      tone: "text-emerald-700 bg-emerald-50 dark:text-emerald-300 dark:bg-emerald-950/60",
      to: "/admin/rides?status=completed",
    },
    {
      label: "Cancelled Rides",
      value: analytics.cancelledRides,
      sub: `${analytics.cancelRate}% cancellation rate`,
      icon: XCircle,
      tone: "text-rose-700 bg-rose-50 dark:text-rose-300 dark:bg-rose-950/60",
      to: "/admin/rides?status=cancelled",
    },
    {
      label: "Pending Checks",
      value: stats.pending_verifications,
      sub: `${analytics.pendingVehicles} vehicles · ${analytics.pendingDocs} docs`,
      icon: CheckSquare,
      tone: "text-amber-700 bg-amber-50 dark:text-amber-300 dark:bg-amber-950/60",
      to: "/admin/verification",
    },
    {
      label: "Safety Queue",
      value: stats.active_sos_alerts + stats.open_reports,
      sub: `${stats.active_sos_alerts} SOS · ${stats.open_reports} reports`,
      icon: ShieldAlert,
      tone:
        stats.active_sos_alerts > 0
          ? "text-red-700 bg-red-100 dark:text-red-300 dark:bg-red-950/80"
          : "text-slate-700 bg-slate-100 dark:text-slate-300 dark:bg-slate-800",
      to: "/admin/reports",
    },
  ];

  const topRoute = analytics.topRoutes[0];
  const healthMetrics = [
    { label: "Booking Acceptance Rate", pct: analytics.acceptanceRate, color: "bg-emerald-600", to: "/admin/bookings?status=accepted" },
    { label: "Member Verification Rate", pct: analytics.verificationRate, color: "bg-navy-700 dark:bg-navy-400", to: "/admin/verification" },
    { label: "Seat Utilization Rate", pct: analytics.seatUtilization, color: "bg-accent-500", to: "/admin/rides" },
    { label: "Ride Completion Rate", pct: analytics.completionRate, color: "bg-emerald-500", to: "/admin/rides?status=completed" },
  ];

  return (
    <div className="space-y-6">
      {/* Header + Controls */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-800 dark:text-slate-100">
            Admin Operations Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Live platform insights — click any card, chart slice, route bar, or member name to drill down.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Date Range Filter */}
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm dark:border-slate-700 dark:bg-slate-900">
            {(["7d", "14d", "30d", "all"] as RangeKey[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setRange(key)}
                className={cn(
                  "rounded-lg px-2.5 py-1 text-xs font-semibold uppercase transition",
                  range === key
                    ? "bg-navy-700 text-white dark:bg-navy-500"
                    : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800",
                )}
              >
                {key}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="btn-outline py-2 text-xs"
            title="Refresh live metrics"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", isFetching && "animate-spin")} />
            Refresh
          </button>

          {stats.pending_verifications > 0 && (
            <Link to="/admin/verification" className="btn-accent py-2 text-xs">
              <CheckSquare className="h-3.5 w-3.5" /> Verify ({stats.pending_verifications})
            </Link>
          )}

          <Link to="/admin/bookings" className="btn-secondary py-2 text-xs">
            <Download className="h-3.5 w-3.5" /> Export Excel / PDF
          </Link>
        </div>
      </div>

      {/* Urgent Alerts */}
      {(stats.active_sos_alerts > 0 || stats.open_reports > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
          <div className="flex items-center gap-2 font-medium">
            <AlertTriangle className="h-4 w-4 text-red-600" />
            <span>
              <strong>Attention required:</strong> {stats.active_sos_alerts} active SOS alert(s) and{" "}
              {stats.open_reports} open complaint(s).
            </span>
          </div>
          <Link
            to="/admin/reports"
            className="rounded-lg bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
          >
            Open Safety Queue
          </Link>
        </div>
      )}

      {/* 8 Clickable KPI Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {kpiCards.map((c) => {
          const Icon = c.icon;
          return (
            <Link
              key={c.label}
              to={c.to}
              className="card group flex flex-col justify-between p-4 transition hover:-translate-y-0.5 hover:border-navy-300 hover:shadow-md dark:hover:border-slate-600"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {c.label}
                </span>
                <span className={cn("flex h-8 w-8 items-center justify-center rounded-lg", c.tone)}>
                  <Icon className="h-4 w-4 stroke-[1.75]" />
                </span>
              </div>
              <div className="mt-3 flex items-end justify-between gap-2">
                <p className="font-mono text-3xl font-bold leading-none text-navy-800 tabular dark:text-slate-100">
                  {c.value}
                </p>
                <ArrowUpRight className="h-4 w-4 text-slate-300 transition group-hover:text-emerald-600 dark:text-slate-600" />
              </div>
              <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">{c.sub}</p>
            </Link>
          );
        })}
      </div>

      {/* Automated Smart Insights Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => topRoute && navigate(`/admin/bookings?q=${encodeURIComponent(topRoute.origin)}`)}
          className="flex items-start gap-3 rounded-2xl border border-navy-200/70 bg-navy-50/70 p-4 text-left transition hover:border-navy-400 dark:border-navy-800 dark:bg-navy-950/40"
        >
          <Route className="mt-0.5 h-5 w-5 shrink-0 text-navy-700 dark:text-navy-300" />
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wide text-navy-600 dark:text-navy-300">
              Top Corridor
            </p>
            <p className="mt-0.5 truncate text-sm font-bold text-navy-900 dark:text-slate-100">
              {topRoute ? topRoute.route : "No routes yet"}
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              {topRoute ? `${topRoute.rides} rides · ${topRoute.bookings} bookings` : "Publish rides to track"}
            </p>
          </div>
        </button>

        <Link
          to="/admin/rides"
          className="flex items-start gap-3 rounded-2xl border border-emerald-200/80 bg-emerald-50/70 p-4 transition hover:border-emerald-400 dark:border-emerald-900/70 dark:bg-emerald-950/30"
        >
          <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" />
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
              Community Free Mix
            </p>
            <p className="mt-0.5 text-sm font-bold text-navy-900 dark:text-slate-100">
              {analytics.freePct}% Free · {analytics.womenPct}% Women Friendly
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              {analytics.freeRides} free / {analytics.paidRides} shared cost
            </p>
          </div>
        </Link>

        <Link
          to="/admin/bookings"
          className="flex items-start gap-3 rounded-2xl border border-amber-200/80 bg-amber-50/70 p-4 transition hover:border-amber-400 dark:border-amber-900/70 dark:bg-amber-950/30"
        >
          <TrendingUp className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-400" />
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-400">
              Shared Cost Value
            </p>
            <p className="mt-0.5 font-mono text-sm font-bold text-navy-900 dark:text-slate-100">
              {analytics.totalRevenueValue > 0 ? formatINR(analytics.totalRevenueValue) : "₹0 (Free Mode)"}
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              {analytics.acceptanceRate}% booking acceptance rate
            </p>
          </div>
        </Link>

        <Link
          to="/admin/verification"
          className="flex items-start gap-3 rounded-2xl border border-orange-200/80 bg-orange-50/70 p-4 transition hover:border-orange-400 dark:border-orange-900/70 dark:bg-orange-950/30"
        >
          <Activity className="mt-0.5 h-5 w-5 shrink-0 text-accent-600 dark:text-orange-400" />
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wide text-accent-600 dark:text-orange-400">
              Action Needed
            </p>
            <p className="mt-0.5 text-sm font-bold text-navy-900 dark:text-slate-100">
              {stats.pending_verifications > 0
                ? `${stats.pending_verifications} verification item(s)`
                : "All caught up!"}
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              {analytics.pendingBookings} pending booking request(s)
            </p>
          </div>
        </Link>
      </div>

      {/* Row 1: Area Trend Chart (8) + Ride Status Donut (4) */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="card p-5 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-navy-800 dark:text-slate-100">
                Activity Trend ({range === "all" ? "Last 30 Days" : `Last ${range.toUpperCase()}`})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Daily rides published, booking requests, and cancellations.
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-slate-200 p-0.5 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setTrendMode("volume")}
                className={cn(
                  "rounded-md px-2.5 py-1 text-[11px] font-semibold",
                  trendMode === "volume"
                    ? "bg-navy-700 text-white dark:bg-navy-500"
                    : "text-slate-600 dark:text-slate-300",
                )}
              >
                Rides &amp; Bookings
              </button>
              <button
                type="button"
                onClick={() => setTrendMode("cancels")}
                className={cn(
                  "rounded-md px-2.5 py-1 text-[11px] font-semibold",
                  trendMode === "cancels"
                    ? "bg-rose-600 text-white"
                    : "text-slate-600 dark:text-slate-300",
                )}
              >
                Cancellations
              </button>
            </div>
          </div>

          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={analytics.trendSeries} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="gradRides" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0F2942" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#0F2942" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="gradBookings" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#059669" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#059669" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="gradCancels" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#E11D48" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#E11D48" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: "#64748B" }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={20}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: "#64748B" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<CustomTooltip />} />
                {trendMode === "volume" ? (
                  <>
                    <Area
                      type="monotone"
                      dataKey="Rides"
                      stroke="#0F2942"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#gradRides)"
                    />
                    <Area
                      type="monotone"
                      dataKey="Bookings"
                      stroke="#059669"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#gradBookings)"
                    />
                  </>
                ) : (
                  <Area
                    type="monotone"
                    dataKey="Cancelled"
                    stroke="#E11D48"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#gradCancels)"
                  />
                )}
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
            <div className="flex items-center gap-4 text-slate-600 dark:text-slate-400">
              {trendMode === "volume" ? (
                <>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-navy-700" /> Rides published
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" /> Booking requests
                  </span>
                </>
              ) : (
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-600" /> Cancelled rides &amp; bookings
                </span>
              )}
            </div>
            <Link
              to="/admin/analytics"
              className="inline-flex items-center gap-1 font-semibold text-navy-700 hover:underline dark:text-emerald-400"
            >
              <BarChart3 className="h-3.5 w-3.5" /> Full Analytics
            </Link>
          </div>
        </div>

        <div className="lg:col-span-4">
          <DonutCard
            title="Ride Status Breakdown"
            subtitle="Click a slice to open filtered rides"
            data={analytics.rideStatusData}
            centerValue={analytics.filteredRidesCount}
            centerLabel="Rides"
            onSliceClick={(status) => navigate(`/admin/rides?status=${status}`)}
          />
        </div>
      </div>

      {/* Row 2: Booking Donut (4) + Fleet Mix Donut (4) + Health Gauges (4) */}
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <DonutCard
            title="Booking Status Mix"
            subtitle="Click a slice to inspect bookings"
            data={analytics.bookingStatusData}
            centerValue={analytics.filteredBookingsCount}
            centerLabel="Bookings"
            onSliceClick={(status) => navigate(`/admin/bookings?status=${status}`)}
          />
        </div>

        <div className="lg:col-span-4">
          <DonutCard
            title="Vehicle & Ride Mix"
            subtitle="Car vs Bike journeys"
            data={analytics.fleetData}
            centerValue={analytics.filteredRidesCount}
            centerLabel="Trips"
            onSliceClick={() => navigate("/admin/rides")}
          />
        </div>

        <div className="card flex flex-col justify-between p-5 md:col-span-2 lg:col-span-4">
          <div>
            <h3 className="text-sm font-semibold text-navy-800 dark:text-slate-100">
              Platform Health Indicators
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Click any metric to inspect underlying records.
            </p>

            <div className="mt-5 space-y-4">
              {healthMetrics.map((m) => (
                <Link key={m.label} to={m.to} className="group block">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700 group-hover:text-navy-700 dark:text-slate-300 dark:group-hover:text-emerald-400">
                      {m.label}
                    </span>
                    <span className="font-mono font-bold text-navy-800 tabular dark:text-slate-100">
                      {m.pct}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={cn("h-full rounded-full transition-all duration-500", m.color)}
                      style={{ width: `${Math.min(100, Math.max(0, m.pct))}%` }}
                    />
                  </div>
                </Link>
              ))}
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 text-center text-[11px] dark:border-slate-800">
            <Link
              to="/admin/rides"
              className="rounded-lg bg-emerald-50 px-2 py-2 font-semibold text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300"
            >
              {analytics.womenFriendlyRides} Women Friendly
            </Link>
            <Link
              to="/admin/rides"
              className="rounded-lg bg-navy-50 px-2 py-2 font-semibold text-navy-700 hover:bg-navy-100 dark:bg-navy-900/60 dark:text-navy-200"
            >
              {analytics.freeRides} Free Seva Rides
            </Link>
          </div>
        </div>
      </div>

      {/* Row 3: Top Routes Horizontal Bar (7) + Verification Pipeline Bar (5) */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="card p-5 lg:col-span-7">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-navy-800 dark:text-slate-100">
                Top Routes by Demand
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Click any route bar to open its bookings &amp; export Excel/PDF.
              </p>
            </div>
          </div>

          {analytics.topRoutes.length === 0 ? (
            <div className="flex h-60 items-center justify-center text-xs text-slate-400">
              No route activity in this range yet
            </div>
          ) : (
            <div className="mt-4 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={analytics.topRoutes}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 10, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: "#64748B" }} />
                  <YAxis
                    type="category"
                    dataKey="route"
                    width={130}
                    tick={{ fontSize: 11, fill: "#475569" }}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar
                    dataKey="rides"
                    name="Rides"
                    fill="#0F2942"
                    radius={[0, 4, 4, 0]}
                    barSize={12}
                    className="cursor-pointer"
                    onClick={(entry) =>
                      entry?.origin && navigate(`/admin/bookings?q=${encodeURIComponent(entry.origin)}`)
                    }
                  />
                  <Bar
                    dataKey="bookings"
                    name="Bookings"
                    fill="#059669"
                    radius={[0, 4, 4, 0]}
                    barSize={12}
                    className="cursor-pointer"
                    onClick={(entry) =>
                      entry?.origin && navigate(`/admin/bookings?q=${encodeURIComponent(entry.origin)}`)
                    }
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card p-5 lg:col-span-5">
          <div>
            <h3 className="text-sm font-semibold text-navy-800 dark:text-slate-100">
              Member Verification Pipeline
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Click any bar to view those members.
            </p>
          </div>

          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={analytics.verificationPipelineData}
                margin={{ top: 10, right: 10, left: -18, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: "#64748B" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: "#64748B" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<CustomTooltip />} />
                <Bar
                  dataKey="Count"
                  radius={[6, 6, 0, 0]}
                  barSize={32}
                  className="cursor-pointer"
                  onClick={(entry) =>
                    entry?.key && navigate(`/admin/users?status=${entry.key}`)
                  }
                >
                  {analytics.verificationPipelineData.map((entry) => (
                    <Cell key={entry.key} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 4: Top Drivers/Passengers Leaderboard (6) + Recent Bookings Activity (6) */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="card p-5 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-navy-800 dark:text-slate-100">
                Top Active Members
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Click any name to open full member profile.
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-slate-200 p-0.5 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setLeaderTab("drivers")}
                className={cn(
                  "rounded-md px-2.5 py-1 text-[11px] font-semibold",
                  leaderTab === "drivers"
                    ? "bg-navy-700 text-white dark:bg-navy-500"
                    : "text-slate-600 dark:text-slate-300",
                )}
              >
                Drivers
              </button>
              <button
                type="button"
                onClick={() => setLeaderTab("passengers")}
                className={cn(
                  "rounded-md px-2.5 py-1 text-[11px] font-semibold",
                  leaderTab === "passengers"
                    ? "bg-emerald-600 text-white"
                    : "text-slate-600 dark:text-slate-300",
                )}
              >
                Passengers
              </button>
            </div>
          </div>

          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {leaderTab === "drivers" ? (
              analytics.topDrivers.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">No drivers yet</p>
              ) : (
                analytics.topDrivers.map((d, idx) => (
                  <div key={d.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-navy-50 font-mono text-[11px] font-bold text-navy-700 dark:bg-navy-900 dark:text-navy-200">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => setSelectedMember({ id: d.id, label: "Driver" })}
                          className="truncate text-left font-bold text-navy-700 underline-offset-2 hover:underline dark:text-emerald-400"
                        >
                          {d.name}
                        </button>
                        {d.username && (
                          <p className="font-mono text-[10px] text-slate-500">@{d.username}</p>
                        )}
                      </div>
                    </div>
                    <div className="shrink-0 text-right font-mono tabular">
                      <p className="font-bold text-navy-800 dark:text-slate-100">{d.rides} rides</p>
                      <p className="text-[10px] text-emerald-700 dark:text-emerald-400">
                        {d.completed} completed · {d.cancelled} cancel
                      </p>
                    </div>
                  </div>
                ))
              )
            ) : analytics.topPassengers.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">No passengers yet</p>
            ) : (
              analytics.topPassengers.map((p, idx) => (
                <div key={p.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-50 font-mono text-[11px] font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => setSelectedMember({ id: p.id, label: "Passenger" })}
                        className="truncate text-left font-bold text-navy-700 underline-offset-2 hover:underline dark:text-emerald-400"
                      >
                        {p.name}
                      </button>
                      {p.username && (
                        <p className="font-mono text-[10px] text-slate-500">@{p.username}</p>
                      )}
                    </div>
                  </div>
                  <div className="shrink-0 text-right font-mono tabular">
                    <p className="font-bold text-navy-800 dark:text-slate-100">
                      {p.bookings} booking{p.bookings > 1 ? "s" : ""}
                    </p>
                    <p className="text-[10px] text-emerald-700 dark:text-emerald-400">
                      {p.completed} completed · {p.seats} seats
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="card p-5 lg:col-span-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-navy-800 dark:text-slate-100">
                Recent Bookings Activity
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Latest passenger &amp; driver actions (names clickable).
              </p>
            </div>
            <Link
              to="/admin/bookings"
              className="text-xs font-semibold text-navy-700 hover:underline dark:text-emerald-400"
            >
              View all →
            </Link>
          </div>

          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {analytics.recentBookings.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">No bookings recorded yet</p>
            ) : (
              analytics.recentBookings.map((b: any) => {
                const isFree =
                  b.rides?.payment_mode === "no_payment" || Number(b.total_amount) === 0;
                return (
                  <div key={b.id} className="space-y-1 py-2.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-navy-800 dark:text-slate-100">
                        {b.rides?.origin_name} → {b.rides?.destination_name}
                      </span>
                      <StatusPill status={b.status} />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      <span>
                        Passenger:{" "}
                        {b.passenger?.id ? (
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedMember({ id: b.passenger.id, label: "Passenger" })
                            }
                            className="font-semibold text-navy-700 underline-offset-2 hover:underline dark:text-emerald-400"
                          >
                            {b.passenger.full_name}
                          </button>
                        ) : (
                          "Unknown"
                        )}{" "}
                        · Driver:{" "}
                        {b.rides?.provider?.id ? (
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedMember({ id: b.rides.provider.id, label: "Driver" })
                            }
                            className="font-semibold text-navy-700 underline-offset-2 hover:underline dark:text-emerald-400"
                          >
                            {b.rides.provider.full_name}
                          </button>
                        ) : (
                          "Unknown"
                        )}
                      </span>
                      <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                        {isFree ? "Free" : formatINR(Number(b.total_amount ?? 0))}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-400">
                      {b.completed_at
                        ? `Completed: ${formatDateTime(b.completed_at)}`
                        : `Booked: ${formatDateTime(b.created_at)}`}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      <AdminMemberModal
        member={selectedMember}
        onClose={() => setSelectedMember(null)}
        onSelectMember={setSelectedMember}
      />
    </div>
  );
}
