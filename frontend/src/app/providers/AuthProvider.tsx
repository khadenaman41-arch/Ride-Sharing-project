import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import {
  clearAdminTabFlag,
  isSupabaseConfigured,
  moveAuthToSessionOnly,
  supabase,
} from "../../lib/supabase";
import type { AdminRoleType, Profile } from "../../types/domain";

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  adminRole: AdminRoleType | null;
  isAdmin: boolean;
  loading: boolean;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [adminRole, setAdminRole] = useState<AdminRoleType | null>(null);
  const [loading, setLoading] = useState(true);

  const loadUserDetails = useCallback(async (userId: string) => {
    const [{ data: profileData }, { data: adminData }] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
      supabase.from("admin_roles").select("role").eq("user_id", userId).maybeSingle(),
    ]);

    const role = (adminData?.role as AdminRoleType | undefined) ?? null;
    if (role) {
      // Security: never leave Main Admin tokens persisted in localStorage across app restarts
      moveAuthToSessionOnly();
    }

    setProfile((profileData as Profile | null) ?? null);
    setAdminRole(role);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (session?.user?.id) {
      await loadUserDetails(session.user.id);
    }
  }, [loadUserDetails, session?.user?.id]);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    let mounted = true;

    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      if (data.session?.user?.id) {
        await loadUserDetails(data.session.user.id);
      }
      if (mounted) setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (nextSession?.user?.id) {
        loadUserDetails(nextSession.user.id).finally(() => setLoading(false));
      } else {
        setProfile(null);
        setAdminRole(null);
        setLoading(false);
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [loadUserDetails]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut({ scope: "local" });
    clearAdminTabFlag();
    setSession(null);
    setProfile(null);
    setAdminRole(null);
  }, []);

  const isAdmin = Boolean(adminRole && !profile?.is_suspended);

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        profile,
        adminRole,
        isAdmin,
        loading,
        refreshProfile,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
