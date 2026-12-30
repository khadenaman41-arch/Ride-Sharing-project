import { useState, type ReactNode } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Bell,
  Car,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  PlusCircle,
  Search,
  Shield,
  ShieldAlert,
  Star,
  Ticket,
  User,
  Users,
  BarChart3,
  CheckSquare,
  Flag,
  X,
} from "lucide-react";
import { useAuth } from "../../app/providers/AuthProvider";
import { SupabaseConfigBanner } from "../shared/StatusUI";
import { cn } from "../../lib/utils";

export function Navbar() {
  const { user, profile, isAdmin, signOut } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await signOut();
    navigate("/");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <SupabaseConfigBanner />
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-700 text-white font-bold">
            S
          </div>
          <div>
            <span className="text-lg font-extrabold tracking-tight text-navy-700">
              Safar<span className="text-emerald-600">Saathi</span>
            </span>
            <span className="hidden text-[10px] font-medium text-slate-500 sm:block">
              Your Journey. Shared.
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-6 md:flex">
          <Link to="/rides" className="text-sm font-medium text-slate-700 hover:text-navy-700">
            Find Ride
          </Link>
          <Link
            to="/dashboard/offer-ride"
            className="text-sm font-medium text-slate-700 hover:text-navy-700"
          >
            Offer a Ride
          </Link>
          <Link to="/how-it-works" className="text-sm font-medium text-slate-700 hover:text-navy-700">
            How It Works
          </Link>
          <Link to="/safety" className="text-sm font-medium text-slate-700 hover:text-navy-700">
            Safety
          </Link>
          <Link to="/about" className="text-sm font-medium text-slate-700 hover:text-navy-700">
            About
          </Link>
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <>
              <Link to="/dashboard/notifications" className="rounded-xl p-2 text-slate-600 hover:bg-slate-100">
                <Bell className="h-5 w-5" />
              </Link>
              <Link to="/dashboard" className="btn-primary py-2">
                <LayoutDashboard className="h-4 w-4" />
                {profile?.full_name?.split(" ")[0] ?? "Dashboard"}
              </Link>
              {isAdmin && (
                <Link to="/admin" className="btn-secondary py-2">
                  <Shield className="h-4 w-4" /> Admin
                </Link>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 hover:text-red-600"
                title="Logout"
              >
                <LogOut className="h-5 w-5" />
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn-outline py-2">
                Login
              </Link>
              <Link to="/signup" className="btn-primary py-2">
                Sign Up
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen(!mobileOpen)}
          className="rounded-xl p-2 text-slate-700 hover:bg-slate-100 md:hidden"
        >
          {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
          <div className="flex flex-col gap-3 text-sm font-medium">
            <Link to="/rides" onClick={() => setMobileOpen(false)}>Find Ride</Link>
            <Link to="/dashboard/offer-ride" onClick={() => setMobileOpen(false)}>Offer a Ride</Link>
            <Link to="/how-it-works" onClick={() => setMobileOpen(false)}>How It Works</Link>
            <Link to="/safety" onClick={() => setMobileOpen(false)}>Safety</Link>
            <Link to="/about" onClick={() => setMobileOpen(false)}>About Us</Link>
            <Link to="/contact" onClick={() => setMobileOpen(false)}>Contact</Link>
            <div className="mt-2 flex gap-2 border-t border-slate-100 pt-3">
              {user ? (
                <>
                  <Link to="/dashboard" onClick={() => setMobileOpen(false)} className="btn-primary flex-1">
                    Dashboard
                  </Link>
                  <button type="button" onClick={handleLogout} className="btn-outline">
                    Logout
                  </button>
                </>
              ) : (
                <>
                  <Link to="/login" onClick={() => setMobileOpen(false)} className="btn-outline flex-1">
                    Login
                  </Link>
                  <Link to="/signup" onClick={() => setMobileOpen(false)} className="btn-primary flex-1">
                    Sign Up
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-navy-800 text-slate-300">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
        <div>
          <span className="text-lg font-extrabold text-white">
            Safar<span className="text-emerald-500">Saathi</span>
          </span>
          <p className="mt-2 text-sm text-slate-400">
            Your Journey. Shared. Peer-to-peer bike & carpooling across Indian intercity routes.
          </p>
        </div>
        <div>
          <h4 className="text-sm font-semibold text-white">Platform</h4>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link to="/rides" className="hover:text-white">Find a Ride</Link></li>
            <li><Link to="/dashboard/offer-ride" className="hover:text-white">Offer a Ride</Link></li>
            <li><Link to="/how-it-works" className="hover:text-white">How It Works</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="text-sm font-semibold text-white">Trust & Safety</h4>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link to="/safety" className="hover:text-white">Safety Center</Link></li>
            <li><Link to="/about" className="hover:text-white">About Us</Link></li>
            <li><Link to="/contact" className="hover:text-white">Contact Support</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="text-sm font-semibold text-white">Popular Indore Routes</h4>
          <ul className="mt-3 space-y-2 text-sm text-slate-400">
            <li>All Indore → Satsang Ghar (Khandwa Naka)</li>
            <li>Vijay Nagar → Super Corridor</li>
            <li>Bhawarkua → Vijay Nagar</li>
            <li>Indore → Ujjain / Dewas / Bhopal</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-navy-700 py-4 text-center text-xs text-slate-400">
        © {new Date().getFullYear()} SafarSaathi. Built for safe peer-to-peer travel in India.
      </div>
    </footer>
  );
}

export function PublicLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}

function SidebarLink({ to, icon, label, end = false }: { to: string; icon: ReactNode; label: string; end?: boolean }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        cn(
          "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition",
          isActive
            ? "bg-navy-700 text-white shadow-sm"
            : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
        )
      }
    >
      {icon}
      <span>{label}</span>
    </NavLink>
  );
}

export function DashboardLayout() {
  const { isAdmin } = useAuth();
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <div className="mx-auto flex w-full max-w-7xl flex-1 gap-6 px-4 py-6 sm:px-6 lg:px-8">
        <aside className="hidden w-64 shrink-0 lg:block">
          <div className="card sticky top-24 space-y-1 p-3">
            <SidebarLink to="/dashboard" end icon={<LayoutDashboard className="h-4 w-4" />} label="Dashboard" />
            <SidebarLink to="/dashboard/profile" icon={<User className="h-4 w-4" />} label="My Profile" />
            <SidebarLink to="/dashboard/vehicles" icon={<Car className="h-4 w-4" />} label="My Vehicles" />
            <SidebarLink to="/dashboard/offer-ride" icon={<PlusCircle className="h-4 w-4" />} label="Offer a Ride" />
            <SidebarLink to="/dashboard/my-rides" icon={<Search className="h-4 w-4" />} label="Published Rides" />
            <SidebarLink to="/dashboard/bookings" icon={<Ticket className="h-4 w-4" />} label="My Bookings" />
            <SidebarLink to="/dashboard/messages" icon={<MessageSquare className="h-4 w-4" />} label="Messages" />
            <SidebarLink to="/dashboard/notifications" icon={<Bell className="h-4 w-4" />} label="Notifications" />
            <SidebarLink to="/dashboard/reviews" icon={<Star className="h-4 w-4" />} label="Reviews" />
            {isAdmin && (
              <div className="mt-3 border-t border-slate-100 pt-3">
                <SidebarLink to="/admin" icon={<Shield className="h-4 w-4 text-emerald-600" />} label="Admin Console" />
              </div>
            )}
          </div>
        </aside>
        <main className="min-w-0 flex-1">
          <div className="mb-4 flex gap-2 overflow-x-auto pb-2 lg:hidden">
            {[
              { to: "/dashboard", label: "Overview" },
              { to: "/dashboard/profile", label: "Profile" },
              { to: "/dashboard/vehicles", label: "Vehicles" },
              { to: "/dashboard/offer-ride", label: "Offer Ride" },
              { to: "/dashboard/my-rides", label: "My Rides" },
              { to: "/dashboard/bookings", label: "Bookings" },
              { to: "/dashboard/messages", label: "Messages" },
              { to: "/dashboard/notifications", label: "Alerts" },
              { to: "/dashboard/reviews", label: "Reviews" },
            ].map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/dashboard"}
                className={({ isActive }) =>
                  cn(
                    "whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold",
                    isActive ? "bg-navy-700 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200",
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </div>
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export function AdminLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <div className="mx-auto flex w-full max-w-7xl flex-1 gap-6 px-4 py-6 sm:px-6 lg:px-8">
        <aside className="hidden w-64 shrink-0 lg:block">
          <div className="card sticky top-24 space-y-1 p-3">
            <div className="px-3 py-2 text-xs font-bold uppercase tracking-wider text-emerald-700">
              Admin Console
            </div>
            <SidebarLink to="/admin" end icon={<ShieldAlert className="h-4 w-4" />} label="Admin Dashboard" />
            <SidebarLink to="/admin/verification" icon={<CheckSquare className="h-4 w-4" />} label="Verifications" />
            <SidebarLink to="/admin/users" icon={<Users className="h-4 w-4" />} label="Users" />
            <SidebarLink to="/admin/rides" icon={<Car className="h-4 w-4" />} label="Rides" />
            <SidebarLink to="/admin/bookings" icon={<Ticket className="h-4 w-4" />} label="Bookings" />
            <SidebarLink to="/admin/reports" icon={<Flag className="h-4 w-4" />} label="Reports & SOS" />
            <SidebarLink to="/admin/analytics" icon={<BarChart3 className="h-4 w-4" />} label="Analytics" />
          </div>
        </aside>
        <main className="min-w-0 flex-1">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
