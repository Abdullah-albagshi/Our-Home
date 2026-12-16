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

export const supabase: SupabaseClient | null =
  url && anonKey
    ? createClient(url, anonKey, {
        auth: { autoRefreshToken: true, persistSession: true, detectSessionInUrl: true, flowType: "pkce" },
      })
    : null;

export const cloudEnabled = supabase != null;

export const RECEIPTS_BUCKET = "receipts";

export function db(): SupabaseClient {
  if (!supabase) throw new Error("Supabase is not configured");
  return supabase;
}
