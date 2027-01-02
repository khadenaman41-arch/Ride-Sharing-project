import { useState, type ReactNode } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart3,
  Bell,
  Car,
  CheckSquare,
  Flag,
  History,
  Home,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  Moon,
  Phone,
  PhoneCall,
  Search,
  Settings,
  Shield,
  ShieldAlert,
  Star,
  Sun,
  Ticket,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "../../app/providers/AuthProvider";
import { useTheme } from "../../app/providers/ThemeProvider";
import { getEmergencyContacts } from "../../services/api";
import { SOSModal, SupabaseConfigBanner } from "../shared/StatusUI";
import { RouteLinkLogo } from "../shared/RouteLinkLogo";
import { cn } from "../../lib/utils";

function ThemeToggleButton() {
  const { resolvedTheme, toggleTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Light mode" : "Dark mode"}
    >
      {isDark ? <Sun className="h-4 w-4 stroke-[1.75]" /> : <Moon className="h-4 w-4 stroke-[1.75]" />}
    </button>
  );
}

function EmergencyContactsSheet({
  open,
  onClose,
  onOpenSos,
}: {
  open: boolean;
  onClose: () => void;
  onOpenSos: () => void;
}) {
  const { user } = useAuth();
  const { data: contacts = [] } = useQuery({
    queryKey: ["emergency-contacts", user?.id],
    queryFn: () => getEmergencyContacts(user!.id),
    enabled: Boolean(user?.id) && open,
  });

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/60 p-3 sm:items-center">
      <div className="w-full max-w-[416px] rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
          <div className="flex items-center gap-2 text-red-700 dark:text-red-400">
            <PhoneCall className="h-5 w-5" />
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Emergency Contacts
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close emergency contacts"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <a
          href="tel:112"
          className="mt-4 flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-700 hover:bg-red-100 dark:border-red-900/70 dark:bg-red-950/50 dark:text-red-300"
        >
          <span className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4" /> India Emergency Helpline
          </span>
          <span className="font-mono text-base">Call 112</span>
        </a>

        <div className="mt-4 space-y-2">
          {!user ? (
            <p className="rounded-xl border border-dashed border-slate-300 px-3 py-4 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
              Log in to view and call your saved emergency contacts.
            </p>
          ) : contacts.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-300 px-3 py-4 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
              No emergency contacts saved yet. Add one in your Profile.
            </p>
          ) : (
            contacts.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-700"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate font-semibold text-slate-900 dark:text-slate-100">
                      {c.name}
                    </span>
                    {c.is_primary && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                        <Star className="h-2.5 w-2.5 fill-current" /> Primary
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {c.relationship} · {c.phone}
                  </p>
                </div>
                <a
                  href={`tel:${c.phone}`}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <Phone className="h-3.5 w-3.5" /> Call
                </a>
              </div>
            ))
          )}
        </div>

        <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          {user && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSos();
              }}
              className="btn-accent flex-1 py-2 text-xs"
            >
              <ShieldAlert className="h-4 w-4" /> Send SOS Alert
            </button>
          )}
          <Link
            to={user ? "/dashboard/profile" : "/login"}
            onClick={onClose}
            className="btn-outline flex-1 py-2 text-xs"
          >
            {user ? "Add / Edit Contacts" : "Log in"}
          </Link>
        </div>
      </div>
    </div>
  );
}

function MobileHeader() {
  const { user, profile } = useAuth();
  const [emergencyOpen, setEmergencyOpen] = useState(false);
  const [sosOpen, setSosOpen] = useState(false);
  const initials = (profile?.full_name ?? user?.email ?? "U")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-[#0F172A]/95">
        <SupabaseConfigBanner />
        <div className="flex h-16 items-center justify-between px-4">
          <Link to="/" aria-label="SafarSaathi Home">
            <RouteLinkLogo compact />
          </Link>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setEmergencyOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-full text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/50"
              aria-label="Emergency Contacts"
              title="Emergency Contacts & SOS"
            >
              <PhoneCall className="h-5 w-5 stroke-[1.75]" />
            </button>
            <Link
              to={user ? "/dashboard/notifications" : "/login"}
              className="relative flex h-9 w-9 items-center justify-center rounded-full text-navy-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              aria-label="Notifications"
            >
              <Bell className="h-5 w-5 stroke-[1.75]" />
            </Link>
            <Link
              to={user ? "/dashboard/profile" : "/login"}
              className="ml-0.5 flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-navy-100 text-xs font-bold text-navy-700 ring-2 ring-white dark:bg-navy-900 dark:text-navy-200 dark:ring-slate-900"
              aria-label="Profile"
            >
              {profile?.avatar_url ? (
                <img src={profile.avatar_url} alt={profile.full_name} className="h-full w-full object-cover" />
              ) : (
                initials
              )}
            </Link>
          </div>
        </div>
      </header>

      <EmergencyContactsSheet
        open={emergencyOpen}
        onClose={() => setEmergencyOpen(false)}
        onOpenSos={() => setSosOpen(true)}
      />
      <SOSModal open={sosOpen} onClose={() => setSosOpen(false)} />
    </>
  );
}

function BottomNav() {
  const location = useLocation();
  const navItems = [
    { to: "/", label: "Home", icon: Home, match: (p: string) => p === "/" },
    {
      to: "/rides",
      label: "Search",
      icon: Search,
      match: (p: string) => p.startsWith("/rides"),
    },
    {
      to: "/dashboard/messages",
      label: "Chat",
      icon: MessageCircle,
      match: (p: string) => p.startsWith("/dashboard/messages"),
    },
    {
      to: "/dashboard/history",
      label: "History",
      icon: History,
      match: (p: string) =>
        p.startsWith("/dashboard/history") ||
        p.startsWith("/dashboard/bookings") ||
        p.startsWith("/dashboard/my-rides"),
    },
    {
      to: "/dashboard/profile",
      label: "Profile",
      icon: Settings,
      match: (p: string) =>
        p === "/dashboard" ||
        p.startsWith("/dashboard/profile") ||
        p.startsWith("/dashboard/vehicles") ||
        p.startsWith("/dashboard/reviews") ||
        p.startsWith("/dashboard/notifications"),
    },
  ];

  return (
    <nav
      aria-label="Primary navigation"
      className="fixed bottom-0 left-1/2 z-40 w-full max-w-[440px] -translate-x-1/2 border-t border-slate-200/80 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur dark:border-slate-800 dark:bg-[#0F172A]/95"
    >
      <div className="grid grid-cols-5">
        {navItems.map((item) => {
          const active = item.match(location.pathname);
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to}
              className={cn(
                "flex flex-col items-center justify-center gap-0.5 py-2.5 text-[11px] font-medium transition-colors",
                active
                  ? "text-emerald-700 dark:text-emerald-400"
                  : "text-slate-500 hover:text-navy-700 dark:text-slate-400 dark:hover:text-slate-200",
              )}
            >
              <Icon className={cn("h-5 w-5", active ? "stroke-[2.25]" : "stroke-[1.75]")} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

function MobileAppFrame({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-[#ECEFF3] dark:bg-[#070B14]">
      <div className="relative mx-auto flex min-h-screen w-full max-w-[440px] flex-col bg-[#F6F7F9] shadow-sm sm:border-x sm:border-slate-200/80 dark:bg-[#0B111E] dark:sm:border-slate-800">
        <MobileHeader />
        <main className="flex-1 pb-24">{children}</main>
        <BottomNav />
      </div>
    </div>
  );
}

export function PublicLayout() {
  return (
    <MobileAppFrame>
      <Outlet />
    </MobileAppFrame>
  );
}

export function DashboardLayout() {
  return (
    <MobileAppFrame>
      <div className="px-4 py-4">
        <Outlet />
      </div>
    </MobileAppFrame>
  );
}

export function AdminLayout() {
  const { signOut } = useAuth();
  const navigate = useNavigate();

  const links = [
    { to: "/admin", label: "Overview", icon: LayoutDashboard, end: true },
    { to: "/admin/verification", label: "Verification", icon: CheckSquare },
    { to: "/admin/users", label: "Users", icon: Users },
    { to: "/admin/rides", label: "Rides", icon: Car },
    { to: "/admin/bookings", label: "Bookings", icon: Ticket },
    { to: "/admin/reports", label: "Reports & SOS", icon: Flag },
    { to: "/admin/analytics", label: "Analytics", icon: BarChart3 },
  ];

  const handleLogout = async () => {
    await signOut();
    navigate("/login", { replace: true });
  };

  return (
    <div className="min-h-screen bg-[#F6F7F9] dark:bg-[#0B111E]">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-[#0F172A]/95">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link to="/admin">
              <RouteLinkLogo compact />
            </Link>
            <span className="inline-flex items-center gap-1 rounded-full bg-navy-50 px-2.5 py-0.5 text-[11px] font-semibold text-navy-700 dark:bg-navy-900 dark:text-navy-200">
              <Shield className="h-3 w-3" /> Main Admin
            </span>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggleButton />
            <button
              type="button"
              onClick={handleLogout}
              className="btn-outline py-1.5 text-xs text-red-600 dark:text-red-400"
              title="Logout"
            >
              <LogOut className="h-3.5 w-3.5" /> Log out
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-12">
          <aside className="lg:col-span-3">
            <nav className="card sticky top-20 space-y-1 p-2.5">
              {links.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      "flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                      isActive
                        ? "bg-navy-700 text-white dark:bg-navy-500"
                        : "text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800",
                    )
                  }
                >
                  <item.icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </nav>
          </aside>
          <section className="min-w-0 lg:col-span-9">
            <Outlet />
          </section>
        </div>
      </div>
    </div>
  );
}
