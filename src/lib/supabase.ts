import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Browser Supabase client for auth, data, receipt storage and live sync.
 *
 * Configured from NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY
 * (the anon / publishable key is safe to ship: row level security limits
 * every user to their own household). When either is missing `supabase` is null
 * and the app shows a setup message.
 */
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** "Stay signed in": when off, the session lives in sessionStorage and ends when the app is closed. */
export const REMEMBER_KEY = "auth.remember";

export function rememberMe(): boolean {
  return typeof localStorage === "undefined" || localStorage.getItem(REMEMBER_KEY) !== "0";
}

export function setRememberMe(on: boolean) {
  localStorage.setItem(REMEMBER_KEY, on ? "1" : "0");
}

const authStorage = {
  getItem: (key: string) => localStorage.getItem(key) ?? sessionStorage.getItem(key),
  setItem: (key: string, value: string) => {
    if (rememberMe()) {
      localStorage.setItem(key, value);
      sessionStorage.removeItem(key);
    } else {
      sessionStorage.setItem(key, value);
      localStorage.removeItem(key);
    }
  },
  removeItem: (key: string) => {
    localStorage.removeItem(key);
    sessionStorage.removeItem(key);
  },
};

export const supabase: SupabaseClient | null =
  url && anonKey
    ? createClient(url, anonKey, {
        auth: {
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: true,
          flowType: "pkce",
          storage: typeof window === "undefined" ? undefined : authStorage,
        },
      })
    : null;

export const cloudEnabled = supabase != null;

export const RECEIPTS_BUCKET = "receipts";

export function db(): SupabaseClient {
  if (!supabase) throw new Error("Supabase is not configured");
  return supabase;
}
