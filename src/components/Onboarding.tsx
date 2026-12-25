"use client";

import dynamic from "next/dynamic";
import { create } from "zustand";

/** The guided tour of the app: starts after creating or joining a home, and from More > App guide. */
export const useOnboarding = create<{ open: boolean; start: () => void; close: () => void }>((set) => ({
  open: false,
  start: () => set({ open: true }),
  close: () => set({ open: false }),
}));

// Loaded only when the tour runs, so it adds nothing to the app's launch.
const AppGuide = dynamic(() => import("./AppGuide"), { ssr: false });

export function OnboardingTour() {
  const open = useOnboarding((s) => s.open);
  return open ? <AppGuide /> : null;
}
