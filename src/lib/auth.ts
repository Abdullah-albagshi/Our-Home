import type { AuthError, Session } from "@supabase/supabase-js";
import { create } from "zustand";
import { db, supabase } from "./supabase";

interface AuthState {
  session: Session | null;
  ready: boolean;
  /** True after opening a password-reset link, until a new password is saved. */
  recovering: boolean;
  setRecovering: (v: boolean) => void;
  init: () => () => void;
}

/** Current Supabase session, kept in sync with auth state changes. */
export const useAuth = create<AuthState>((set) => ({
  session: null,
  ready: false,
  recovering: false,
  setRecovering: (recovering) => set({ recovering }),
  init: () => {
    if (!supabase) {
      set({ ready: true });
      return () => {};
    }
    void supabase.auth.getSession().then(({ data }) => set({ session: data.session, ready: true }));
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      set({ session, ready: true });
      if (event === "PASSWORD_RECOVERY") set({ recovering: true });
    });
    return () => data.subscription.unsubscribe();
  },
}));

export const useUserId = () => useAuth((s) => s.session?.user.id ?? null);

const redirectTo = () => window.location.origin;

export async function signIn(email: string, password: string) {
  const { error } = await db().auth.signInWithPassword({ email, password });
  if (error) throw error;
}

export async function signUp(email: string, password: string, name?: string) {
  const { data, error } = await db().auth.signUp({
    email,
    password,
    options: { emailRedirectTo: redirectTo(), data: name ? { full_name: name } : undefined },
  });
  if (error) throw error;
  return { needsConfirmation: !data.session };
}

/** Emails a one-time code (and a sign-in link). New emails get an account. */
export async function sendEmailCode(email: string) {
  const { error } = await db().auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo() } });
  if (error) throw error;
}

/** Checks a 6-digit code from a sign-in, sign-up or reset email. */
export async function verifyEmailCode(email: string, token: string, kind: "signin" | "recovery") {
  const { error } = await db().auth.verifyOtp({ email, token, type: kind === "recovery" ? "recovery" : "email" });
  if (error) throw error;
}

export async function sendPasswordReset(email: string) {
  const { error } = await db().auth.resetPasswordForEmail(email, { redirectTo: redirectTo() });
  if (error) throw error;
}

export async function updatePassword(password: string) {
  const { error } = await db().auth.updateUser({ password });
  if (error) throw error;
}

/** Sends a confirmation to the new address; the change applies once it is confirmed. */
export async function updateEmail(email: string) {
  const { error } = await db().auth.updateUser({ email }, { emailRedirectTo: redirectTo() });
  if (error) throw error;
}

export async function signInWithGoogle() {
  const { error } = await db().auth.signInWithOAuth({ provider: "google", options: { redirectTo: redirectTo() } });
  if (error) throw error;
}

export const googleEnabled = process.env.NEXT_PUBLIC_AUTH_GOOGLE === "1";

/** "global" signs out every device this account is signed in on. */
export async function signOut(scope: "local" | "global" = "local") {
  await supabase?.auth.signOut({ scope });
}

/** Maps Supabase auth errors to translation keys under auth.errors; null when there is no friendly text. */
export function authErrorKey(err: unknown): string | null {
  const e = err as Partial<AuthError> | null;
  const code = e?.code ?? "";
  const msg = (e?.message ?? "").toLowerCase();
  if (code === "invalid_credentials" || msg.includes("invalid login")) return "auth.errors.invalidCredentials";
  if (code === "email_not_confirmed" || msg.includes("not confirmed")) return "auth.errors.notConfirmed";
  if (code === "user_already_exists" || msg.includes("already registered")) return "auth.errors.exists";
  if (code === "weak_password" || msg.includes("password should")) return "auth.errors.weakPassword";
  if (code === "otp_expired" || msg.includes("expired") || msg.includes("invalid otp") || msg.includes("token has"))
    return "auth.errors.badCode";
  if (code === "over_email_send_rate_limit" || code === "over_request_rate_limit" || msg.includes("rate limit"))
    return "auth.errors.rateLimit";
  if (code === "same_password") return "auth.errors.samePassword";
  if (msg.includes("failed to fetch") || msg.includes("network")) return "auth.errors.network";
  return null;
}

/** 0–4 rough password strength for the hint under the password field. */
export function passwordStrength(pw: string): number {
  if (!pw) return 0;
  let score = 0;
  if (pw.length >= 8) score++;
  if (pw.length >= 12) score++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) score++;
  else if (/\d/.test(pw) || /[^A-Za-z0-9]/.test(pw)) score += 0.5;
  return Math.min(4, Math.floor(score)) || 1;
}
