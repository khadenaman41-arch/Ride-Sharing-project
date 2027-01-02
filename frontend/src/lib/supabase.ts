import { createClient, type SupportedStorage } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const ADMIN_TAB_KEY = "safarsaathi-admin-tab";
export const VISITED_KEY = "safarsaathi-visited";

export function isAdminTabSession(): boolean {
  try {
    return window.sessionStorage.getItem(ADMIN_TAB_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * Moves any Supabase auth keys for the current project from localStorage into
 * sessionStorage-only so Main Admin MUST re-enter ID & password every time the
 * browser/app is closed and reopened (and stays isolated from normal user tabs).
 */
export function moveAuthToSessionOnly(): void {
  try {
    window.sessionStorage.setItem(ADMIN_TAB_KEY, "1");
    const keys: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith("sb-") && k.endsWith("-auth-token")) {
        keys.push(k);
      }
    }
    for (const k of keys) {
      const val = window.localStorage.getItem(k);
      if (val !== null) {
        window.sessionStorage.setItem(k, val);
        window.localStorage.removeItem(k);
      }
    }
  } catch {
    // ignore storage errors
  }
}

export function clearAdminTabFlag(): void {
  try {
    window.sessionStorage.removeItem(ADMIN_TAB_KEY);
  } catch {
    // ignore
  }
}

/**
 * Normal users persist in localStorage (stay logged in until logout or app uninstall).
 * Main Admin uses sessionStorage only (must log in with ID & password on every fresh open).
 */
const smartAuthStorage: SupportedStorage = {
  getItem(key) {
    try {
      const sessionVal = window.sessionStorage.getItem(key);
      if (sessionVal !== null) return sessionVal;
      if (isAdminTabSession()) return null;
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem(key, value) {
    try {
      if (isAdminTabSession()) {
        window.sessionStorage.setItem(key, value);
      } else {
        window.localStorage.setItem(key, value);
      }
    } catch {
      // ignore
    }
  },
  removeItem(key) {
    try {
      window.sessionStorage.removeItem(key);
      if (!isAdminTabSession()) {
        window.localStorage.removeItem(key);
      }
    } catch {
      // ignore
    }
  },
};

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    !supabaseUrl.includes("your-project-ref") &&
    !supabaseAnonKey.includes("your-supabase-anon-key"),
);

export const supabase = createClient(
  supabaseUrl || "https://placeholder.supabase.co",
  supabaseAnonKey || "placeholder-anon-key",
  {
    auth: {
      persistSession: true,
      storage: smartAuthStorage,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  },
);
