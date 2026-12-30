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
            <h1 className="text-2xl font-bold text-navy-800">
              Welcome, {profile?.full_name ?? "Traveller"}
            </h1>
            <VerifiedBadge verified={profile?.verification_status === "verified"} />
            {profile && <StatusPill status={profile.verification_status} />}
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Manage your vehicles, publish intercity rides, and track your bookings.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => setSosOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 px-3.5 py-2 text-sm font-semibold text-red-700 hover:bg-red-100"
          >
            <ShieldAlert className="h-4 w-4" /> Safety SOS
          </button>
          <Link to="/rides" className="btn-outline">
            <Search className="h-4 w-4" /> Find Ride
          </Link>
          <Link to="/dashboard/offer-ride" className="btn-secondary">
            <PlusCircle className="h-4 w-4" /> Offer Ride
          </Link>
        </div>
      </div>

      {/* Verification Reminder */}
      {profile?.verification_status !== "verified" && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
          <strong>Complete Your Verification:</strong> Verify your mobile number in{" "}
          <Link to="/dashboard/profile" className="font-semibold underline">
            My Profile
          </Link>{" "}
          and upload your vehicle documents in{" "}
          <Link to="/dashboard/vehicles" className="font-semibold underline">
            My Vehicles
          </Link>{" "}
          to unlock ride publishing. You can already search and request rides as a seeker.
        </div>
      )}

      {/* Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase">Active Rides</span>
            <Car className="h-5 w-5 text-navy-700" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-navy-800">{activeRides}</p>
          <p className="mt-1 text-xs text-slate-500">{vehicles.length} vehicle(s) registered</p>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase">Active Bookings</span>
            <Ticket className="h-5 w-5 text-emerald-600" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-navy-800">{activeBookings}</p>
          <p className="mt-1 text-xs text-slate-500">{myBookings.length} total booking(s)</p>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase">Rating</span>
            <Star className="h-5 w-5 text-amber-500" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-navy-800">
            {Number(profile?.average_rating ?? 0).toFixed(1)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {profile?.completed_rides_count ?? 0} completed rides
          </p>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase">Unread Alerts</span>
            <Bell className="h-5 w-5 text-accent-500" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-navy-800">{unreadCount}</p>
          <Link to="/dashboard/notifications" className="mt-1 inline-block text-xs font-semibold text-navy-700 hover:underline">
            View notifications →
          </Link>
        </div>
      </div>

      <SOSModal open={sosOpen} onClose={() => setSosOpen(false)} />
    </div>
  );
}
