"use client";

import { useEffect, useRef } from "react";
import { create } from "zustand";
import { useUserId } from "./auth";
import { supabase } from "./supabase";

/**
 * Live "Abdullah is shopping now" between the two phones, using Supabase Realtime
 * presence (nothing is stored in the database). AppShell keeps one channel open;
 * the shopping page flips `shopping` on while it's showing.
 */

export interface Shopper {
  userId: string;
  since: string;
}

interface PresenceState {
  /** This phone is in shopping mode. */
  shopping: boolean;
  /** Other members currently in shopping mode. */
  others: Shopper[];
  setShopping: (v: boolean) => void;
  setOthers: (o: Shopper[]) => void;
}

export const useShoppingPresence = create<PresenceState>((set) => ({
  shopping: false,
  others: [],
  setShopping: (shopping) => set({ shopping }),
  setOthers: (others) => set({ others }),
}));

/** Joins the household's presence channel and tracks this phone while it's shopping. */
export function useShoppingPresenceSync(householdId: string) {
  const userId = useUserId();
  const shopping = useShoppingPresence((s) => s.shopping);
  const setOthers = useShoppingPresence((s) => s.setOthers);
  const channelRef = useRef<ReturnType<NonNullable<typeof supabase>["channel"]> | null>(null);
  const joined = useRef(false);
  const since = useRef<string | null>(null);

  useEffect(() => {
    if (!supabase || !userId) return;
    const channel = supabase.channel(`shopping:${householdId}`, { config: { presence: { key: userId } } });
    channelRef.current = channel;
    channel
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState<{ shopping?: boolean; since?: string }>();
        const others: Shopper[] = [];
        for (const [key, metas] of Object.entries(state)) {
          if (key === userId) continue;
          const meta = metas.find((m) => m.shopping);
          if (meta) others.push({ userId: key, since: meta.since ?? new Date().toISOString() });
        }
        setOthers(others);
      })
      .subscribe((status) => {
        joined.current = status === "SUBSCRIBED";
        if (joined.current && useShoppingPresence.getState().shopping) {
          void channel.track({ shopping: true, since: since.current ?? new Date().toISOString() });
        }
      });
    return () => {
      joined.current = false;
      channelRef.current = null;
      setOthers([]);
      void supabase?.removeChannel(channel);
    };
  }, [householdId, userId, setOthers]);

  useEffect(() => {
    const channel = channelRef.current;
    if (shopping) since.current = new Date().toISOString();
    if (!channel || !joined.current) return;
    if (shopping) void channel.track({ shopping: true, since: since.current });
    else void channel.untrack();
  }, [shopping]);
}
