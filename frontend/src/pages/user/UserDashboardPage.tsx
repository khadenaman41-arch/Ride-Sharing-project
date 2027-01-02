import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Bell,
  Car,
  PlusCircle,
  Search,
  ShieldAlert,
  Star,
  Ticket,
} from "lucide-react";
import { useAuth } from "../../app/providers/AuthProvider";
import { getMyBookings, getMyPublishedRides, getMyVehicles, getNotifications } from "../../services/api";
import { SOSModal, StatusPill, VerifiedBadge } from "../../components/shared/StatusUI";

export function UserDashboardPage() {
  const { user, profile } = useAuth();
  const [sosOpen, setSosOpen] = useState(false);

  const { data: vehicles = [] } = useQuery({
    queryKey: ["my-vehicles", user?.id],
    queryFn: () => getMyVehicles(user!.id),
    enabled: Boolean(user?.id),
  });

  const { data: myRides = [] } = useQuery({
    queryKey: ["my-published-rides", user?.id],
    queryFn: () => getMyPublishedRides(user!.id),
    enabled: Boolean(user?.id),
  });

  const { data: myBookings = [] } = useQuery({
    queryKey: ["my-bookings", user?.id],
    queryFn: () => getMyBookings(user!.id),
    enabled: Boolean(user?.id),
  });

  const { data: notifications = [] } = useQuery({
    queryKey: ["notifications", user?.id],
    queryFn: () => getNotifications(user!.id),
    enabled: Boolean(user?.id),
  });

  const unreadCount = notifications.filter((n) => !n.is_read).length;
  const activeRides = myRides.filter((r: any) => ["active", "fully_booked", "started"].includes(r.status)).length;
  const activeBookings = myBookings.filter((b: any) => ["pending", "accepted"].includes(b.status)).length;

  return (
    <div className="space-y-6">
      <div className="card flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-medium text-slate-900 dark:text-slate-100">Traveller overview</h1>
            <VerifiedBadge verified={profile?.verification_status === "verified"} />
            {profile && <StatusPill status={profile.verification_status} />}
          </div>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {profile?.full_name ?? "Member"}
            {profile?.username ? ` · @${profile.username}` : ""} · {profile?.city ?? "Indore"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => setSosOpen(true)}
            className="inline-flex items-center gap-2 rounded-[10px] border border-red-200 bg-red-50/70 px-3.5 py-2 text-sm font-medium text-red-700 transition-colors hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300 dark:hover:bg-red-950"
          >
            <ShieldAlert className="h-4 w-4 stroke-[1.5]" /> Safety SOS
          </button>
          <Link to="/rides" className="btn-outline">
            <Search className="h-4 w-4 stroke-[1.5]" /> Find ride
          </Link>
          <Link to="/dashboard/offer-ride" className="btn-primary">
            <PlusCircle className="h-4 w-4 stroke-[1.5]" /> Offer ride
          </Link>
        </div>
      </div>

      {profile?.verification_status !== "verified" && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          Complete verification in{" "}
          <Link to="/dashboard/profile" className="font-medium underline">
            Profile
          </Link>{" "}
          and upload your vehicle documents in{" "}
          <Link to="/dashboard/vehicles" className="font-medium underline">
            Vehicles
          </Link>{" "}
          to publish rides. You can already search and request rides as a passenger.
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link to="/dashboard/my-rides" className="card p-5 transition-colors hover:border-slate-900/20 dark:hover:border-slate-700">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Active rides</span>
            <Car className="h-4 w-4 stroke-[1.5]" />
          </div>
          <p className="mt-2 font-mono text-[28px] font-medium leading-none text-slate-900 tabular dark:text-slate-100">
            {activeRides}
          </p>
          <p className="mt-2 text-xs text-slate-500 tabular dark:text-slate-400">{vehicles.length} vehicle(s) registered</p>
        </Link>

        <Link to="/dashboard/bookings" className="card p-5 transition-colors hover:border-slate-900/20 dark:hover:border-slate-700">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Active bookings</span>
            <Ticket className="h-4 w-4 stroke-[1.5]" />
          </div>
          <p className="mt-2 font-mono text-[28px] font-medium leading-none text-slate-900 tabular dark:text-slate-100">
            {activeBookings}
          </p>
          <p className="mt-2 text-xs text-slate-500 tabular dark:text-slate-400">{myBookings.length} total booking(s)</p>
        </Link>

        <Link to="/dashboard/reviews" className="card p-5 transition-colors hover:border-slate-900/20 dark:hover:border-slate-700">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Trust rating</span>
            <Star className="h-4 w-4 stroke-[1.5]" />
          </div>
          <p className="mt-2 font-mono text-[28px] font-medium leading-none text-slate-900 tabular dark:text-slate-100">
            {Number(profile?.average_rating ?? 0).toFixed(1)}
          </p>
          <p className="mt-2 text-xs text-slate-500 tabular dark:text-slate-400">
            {profile?.completed_rides_count ?? 0} completed rides
          </p>
        </Link>

        <div className="card p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Unread alerts</span>
            <Bell className="h-4 w-4 stroke-[1.5]" />
          </div>
          <p className="mt-2 font-mono text-[28px] font-medium leading-none text-slate-900 tabular dark:text-slate-100">
            {unreadCount}
          </p>
          <Link to="/dashboard/notifications" className="mt-2 inline-block text-xs font-medium text-navy-700 hover:underline dark:text-navy-300">
            View notifications
          </Link>
        </div>
      </div>

      <SOSModal open={sosOpen} onClose={() => setSosOpen(false)} />
    </div>
  );
}
