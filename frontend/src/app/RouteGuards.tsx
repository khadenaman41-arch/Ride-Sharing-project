import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "./providers/AuthProvider";
import { VISITED_KEY } from "../lib/supabase";

export function RequireAuth() {
  const { user, profile, isAdmin, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-navy-700 border-t-transparent dark:border-navy-400 dark:border-t-transparent" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  // Main Admin only accesses the Admin Dashboard console
  if (isAdmin) {
    return <Navigate to="/admin" replace />;
  }

  if (profile?.is_suspended) {
    return (
      <div className="mx-auto mt-16 max-w-md rounded-2xl border border-red-200 bg-red-50 p-6 text-center dark:border-red-900/60 dark:bg-red-950/40">
        <h2 className="text-lg font-bold text-red-900 dark:text-red-200">Account Suspended</h2>
        <p className="mt-2 text-sm text-red-700 dark:text-red-300">
          {profile.suspension_reason || "Your account has been suspended by platform moderation."}
        </p>
      </div>
    );
  }

  return <Outlet />;
}

export function RequireAdmin() {
  const { user, isAdmin, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-navy-700 border-t-transparent dark:border-navy-400 dark:border-t-transparent" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (!isAdmin) {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}

export function PublicOnly() {
  const { user, isAdmin, loading } = useAuth();

  if (loading) return null;
  if (user) {
    return <Navigate to={isAdmin ? "/admin" : "/"} replace />;
  }
  return <Outlet />;
}

export function FirstVisitSignupGate() {
  const { user, isAdmin, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-navy-700 border-t-transparent dark:border-navy-400 dark:border-t-transparent" />
      </div>
    );
  }

  // Main Admin always goes straight to Admin Dashboard
  if (user && isAdmin) {
    return <Navigate to="/admin" replace />;
  }

  // First-time visitor (no account & never visited before) goes straight to Signup
  if (!user) {
    try {
      if (window.localStorage.getItem(VISITED_KEY) !== "1") {
        window.localStorage.setItem(VISITED_KEY, "1");
        return <Navigate to="/signup" replace />;
      }
    } catch {
      // ignore storage access issues
    }
  }

  return <Outlet />;
}
