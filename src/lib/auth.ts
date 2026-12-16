import type { Session } from "@supabase/supabase-js";
import { create } from "zustand";
import { supabase } from "./supabase";

interface AuthState {
  session: Session | null;
  ready: boolean;
  init: () => () => void;
}

/** Current Supabase session, kept in sync with auth state changes. */
export const useAuth = create<AuthState>((set) => ({
  session: null,
  ready: false,
  init: () => {
    if (!supabase) {
      set({ ready: true });
      return () => {};
    }
    void supabase.auth.getSession().then(({ data }) => set({ session: data.session, ready: true }));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => set({ session, ready: true }));
    return () => data.subscription.unsubscribe();
  },
}));

export const useUserId = () => useAuth((s) => s.session?.user.id ?? null);

export async function signIn(email: string, password: string) {
  const { error } = await supabase!.auth.signInWithPassword({ email, password });
  if (error) throw error;
}

export async function signUp(email: string, password: string) {
  const { data, error } = await supabase!.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: window.location.origin },
  });
  if (error) throw error;
  return { needsConfirmation: !data.session };
}

export async function signOut() {
  await supabase?.auth.signOut();
}
