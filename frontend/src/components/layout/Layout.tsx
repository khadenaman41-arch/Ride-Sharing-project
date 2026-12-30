import { useState, type ReactNode } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  BarChart3,
  Bell,
  Car,
  CheckSquare,
  Flag,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  PlusCircle,
  Search,
  Shield,
  ShieldAlert,
  Star,
  Sun,
  Ticket,
  User,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "../../app/providers/AuthProvider";
import { useTheme } from "../../app/providers/ThemeProvider";
import { SupabaseConfigBanner } from "../shared/StatusUI";
import { cn } from "../../lib/utils";

function BrandMark() {
  return (
    <svg viewBox="0 0 32 32" className="h-8 w-8 shrink-0" fill="none" aria-hidden="true">
      <rect width="32" height="32" rx="8" className="fill-navy-700 dark:fill-navy-500" />
      <circle cx="10" cy="21" r="2.5" fill="#10B981" />
      <circle cx="22" cy="11" r="2.5" fill="#FFFFFF" />
      <path d="M10 18.5C10 14 22 18 22 13.5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function ThemeToggleButton() {
  const { resolvedTheme, toggleTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="flex h-9 w-9 items-center justify-center rounded-[8px] border border-slate-900/10 bg-white text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
      title={isDark ? "Switch to light mode" : "Switch to dark mode"}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
    >
      {isDark ? <Sun className="h-4 w-4 stroke-[1.5] text-amber-400" /> : <Moon className="h-4 w-4 stroke-[1.5]" />}
    </button>
  );
}

export function Navbar() {
  const { user, profile, isAdmin, signOut } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await signOut();
    navigate("/");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-900/[0.08] bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/95">
      <SupabaseConfigBanner />
      <div className="mx-auto flex h-[60px] max-w-[1440px] items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2.5">
          <BrandMark />
          <span className="text-[17px] font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Safar<span className="text-emerald-700 dark:text-emerald-400">Saathi</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-6 md:flex">
          <Link to="/rides" className="text-[14px] font-medium text-slate-600 transition-colors hover:text-slate-900 dark:text-slate-300 dark:hover:text-white">
            Find ride
          </Link>
          <Link
            to="/dashboard/offer-ride"
            className="text-[14px] font-medium text-slate-600 transition-colors hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
          >
            Offer a ride
          </Link>
          <Link to="/how-it-works" className="text-[14px] font-medium text-slate-600 transition-colors hover:text-slate-900 dark:text-slate-300 dark:hover:text-white">
            How it works
          </Link>
          <Link to="/safety" className="text-[14px] font-medium text-slate-600 transition-colors hover:text-slate-900 dark:text-slate-300 dark:hover:text-white">
            Safety
          </Link>
          <Link to="/about" className="text-[14px] font-medium text-slate-600 transition-colors hover:text-slate-900 dark:text-slate-300 dark:hover:text-white">
            About
          </Link>
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          <ThemeToggleButton />
          {user ? (
            <>
              <Link
                to="/dashboard/notifications"
                className="flex h-9 w-9 items-center justify-center rounded-[8px] text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4 stroke-[1.5]" />
              </Link>
              <Link to="/dashboard" className="btn-primary h-9 px-3.5 py-0 text-[13px]">
                <LayoutDashboard className="h-4 w-4 stroke-[1.5]" />
                {profile?.full_name?.split(" ")[0] ?? "Dashboard"}
              </Link>
              {isAdmin && (
                <Link to="/admin" className="btn-outline h-9 px-3.5 py-0 text-[13px]">
                  <Shield className="h-4 w-4 stroke-[1.5] text-emerald-700 dark:text-emerald-400" /> Admin
                </Link>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="flex h-9 w-9 items-center justify-center rounded-[8px] text-slate-500 transition-colors hover:bg-slate-100 hover:text-red-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-red-400"
                title="Log out"
                aria-label="Log out"
              >
                <LogOut className="h-4 w-4 stroke-[1.5]" />
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="px-3 py-1.5 text-[14px] font-medium text-slate-600 transition-colors hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
              >
                Log in
              </Link>
              <Link to="/signup" className="btn-primary h-9 px-4 py-0 text-[13px]">
                Sign up
              </Link>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 md:hidden">
          <ThemeToggleButton />
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="flex h-9 w-9 items-center justify-center rounded-[8px] text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="h-5 w-5 stroke-[1.5]" /> : <Menu className="h-5 w-5 stroke-[1.5]" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-900/[0.08] bg-white px-4 py-4 dark:border-slate-800 dark:bg-slate-900 md:hidden">
          <div className="flex flex-col gap-3 text-sm font-medium text-slate-700 dark:text-slate-200">
            <Link to="/rides" onClick={() => setMobileOpen(false)}>Find ride</Link>
            <Link to="/dashboard/offer-ride" onClick={() => setMobileOpen(false)}>Offer a ride</Link>
            <Link to="/how-it-works" onClick={() => setMobileOpen(false)}>How it works</Link>
            <Link to="/safety" onClick={() => setMobileOpen(false)}>Safety</Link>
            <Link to="/about" onClick={() => setMobileOpen(false)}>About</Link>
            <Link to="/contact" onClick={() => setMobileOpen(false)}>Contact</Link>
            <div className="mt-2 flex gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
              {user ? (
                <>
                  <Link to="/dashboard" onClick={() => setMobileOpen(false)} className="btn-primary flex-1">
                    Dashboard
                  </Link>
                  <button type="button" onClick={handleLogout} className="btn-outline">
                    Log out
                  </button>
                </>
              ) : (
                <>
                  <Link to="/login" onClick={() => setMobileOpen(false)} className="btn-outline flex-1">
                    Log in
                  </Link>
                  <Link to="/signup" onClick={() => setMobileOpen(false)} className="btn-primary flex-1">
                    Sign up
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
    <footer className="border-t border-slate-900/[0.08] bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
      <div className="mx-auto grid max-w-[1440px] gap-8 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
        <div>
          <div className="flex items-center gap-2">
            <BrandMark />
            <span className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Safar<span className="text-emerald-700 dark:text-emerald-400">Saathi</span>
            </span>
          </div>
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
            Shared bike and car journeys across Indore and nearby Madhya Pradesh routes.
          </p>
        </div>
        <div>
          <h4 className="text-sm font-medium text-slate-900 dark:text-slate-100">Platform</h4>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link to="/rides" className="hover:text-slate-900 dark:hover:text-white">Find a ride</Link></li>
            <li><Link to="/dashboard/offer-ride" className="hover:text-slate-900 dark:hover:text-white">Offer a ride</Link></li>
            <li><Link to="/how-it-works" className="hover:text-slate-900 dark:hover:text-white">How it works</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="text-sm font-medium text-slate-900 dark:text-slate-100">Trust and safety</h4>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link to="/safety" className="hover:text-slate-900 dark:hover:text-white">Safety center</Link></li>
            <li><Link to="/about" className="hover:text-slate-900 dark:hover:text-white">About</Link></li>
            <li><Link to="/contact" className="hover:text-slate-900 dark:hover:text-white">Contact support</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="text-sm font-medium text-slate-900 dark:text-slate-100">Indore corridors</h4>
          <ul className="mt-3 space-y-2 text-sm text-slate-500 dark:text-slate-400">
            <li>All Indore to Satsang Ghar (Khandwa Naka)</li>
            <li>Vijay Nagar to Super Corridor</li>
            <li>Bhawarkua to Vijay Nagar</li>
            <li>Indore to Ujjain, Dewas and Bhopal</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-slate-900/[0.06] py-5 text-center text-xs text-slate-500 dark:border-slate-800/80 dark:text-slate-400">
        © {new Date().getFullYear()} SafarSaathi · Indore, Madhya Pradesh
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
          "flex h-9 items-center gap-2.5 rounded-[8px] px-3 text-[14px] font-medium transition-colors duration-150 ease-calm",
          isActive
            ? "bg-navy-700 text-white dark:bg-navy-500"
            : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white",
        )
      }
    >
      <span className="flex w-5 shrink-0 items-center justify-center">{icon}</span>
      <span className="truncate">{label}</span>
    </NavLink>
  );
}

export function DashboardLayout() {
  const { isAdmin } = useAuth();
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 gap-6 px-4 py-6 sm:px-6 lg:px-8">
        <aside className="hidden w-[248px] shrink-0 lg:block">
          <div className="card sticky top-20 p-3">
            <p className="mb-2 px-3 pt-1 text-xs font-medium text-slate-500 dark:text-slate-400">Traveller menu</p>
            <div className="flex flex-col gap-0.5">
              <SidebarLink to="/dashboard" end icon={<LayoutDashboard className="h-4 w-4 stroke-[1.5]" />} label="Overview" />
              <SidebarLink to="/dashboard/profile" icon={<User className="h-4 w-4 stroke-[1.5]" />} label="Profile" />
              <SidebarLink to="/dashboard/vehicles" icon={<Car className="h-4 w-4 stroke-[1.5]" />} label="Vehicles" />
              <SidebarLink to="/dashboard/offer-ride" icon={<PlusCircle className="h-4 w-4 stroke-[1.5]" />} label="Offer a ride" />
              <SidebarLink to="/dashboard/my-rides" icon={<Search className="h-4 w-4 stroke-[1.5]" />} label="Published rides" />
              <SidebarLink to="/dashboard/bookings" icon={<Ticket className="h-4 w-4 stroke-[1.5]" />} label="Bookings" />
              <SidebarLink to="/dashboard/messages" icon={<MessageSquare className="h-4 w-4 stroke-[1.5]" />} label="Messages" />
              <SidebarLink to="/dashboard/notifications" icon={<Bell className="h-4 w-4 stroke-[1.5]" />} label="Notifications" />
              <SidebarLink to="/dashboard/reviews" icon={<Star className="h-4 w-4 stroke-[1.5]" />} label="Reviews" />
            </div>
            {isAdmin && (
              <div className="mt-4 border-t border-slate-900/[0.06] pt-3 dark:border-slate-800">
                <p className="mb-2 px-3 text-xs font-medium text-slate-500 dark:text-slate-400">Administration</p>
                <SidebarLink to="/admin" icon={<Shield className="h-4 w-4 stroke-[1.5]" />} label="Admin console" />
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
              { to: "/dashboard/offer-ride", label: "Offer ride" },
              { to: "/dashboard/my-rides", label: "My rides" },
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
                    "whitespace-nowrap rounded-[8px] px-3 py-1.5 text-xs font-medium transition-colors",
                    isActive
                      ? "bg-navy-700 text-white dark:bg-navy-500"
                      : "bg-white text-slate-600 ring-1 ring-slate-900/10 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700",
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
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 gap-6 px-4 py-6 sm:px-6 lg:px-8">
        <aside className="hidden w-[248px] shrink-0 lg:block">
          <div className="card sticky top-20 p-3">
            <p className="mb-2 px-3 pt-1 text-xs font-medium text-slate-500 dark:text-slate-400">Admin console</p>
            <div className="flex flex-col gap-0.5">
              <SidebarLink to="/admin" end icon={<ShieldAlert className="h-4 w-4 stroke-[1.5]" />} label="Overview" />
              <SidebarLink to="/admin/verification" icon={<CheckSquare className="h-4 w-4 stroke-[1.5]" />} label="Verifications" />
              <SidebarLink to="/admin/users" icon={<Users className="h-4 w-4 stroke-[1.5]" />} label="Users" />
              <SidebarLink to="/admin/rides" icon={<Car className="h-4 w-4 stroke-[1.5]" />} label="Rides" />
              <SidebarLink to="/admin/bookings" icon={<Ticket className="h-4 w-4 stroke-[1.5]" />} label="Bookings" />
              <SidebarLink to="/admin/reports" icon={<Flag className="h-4 w-4 stroke-[1.5]" />} label="Reports & SOS" />
              <SidebarLink to="/admin/analytics" icon={<BarChart3 className="h-4 w-4 stroke-[1.5]" />} label="Analytics" />
            </div>
          </div>
        </aside>
        <main className="min-w-0 flex-1">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
