"use client";

/**
 * The number on the Home Screen app icon (iPhone 16.4+ when added to the Home
 * Screen, and desktop PWAs). Several features add to it, each under its own
 * source name ("chat", "reminders", …); the icon shows the sum.
 */
const counts = new Map<string, number>();

export function setBadgeSource(source: string, count: number) {
  counts.set(source, Math.max(0, Math.floor(count)));
  if (typeof navigator === "undefined") return;
  const nav = navigator as Navigator & {
    setAppBadge?: (n?: number) => Promise<void>;
    clearAppBadge?: () => Promise<void>;
  };
  const total = [...counts.values()].reduce((a, b) => a + b, 0);
  if (total > 0) void nav.setAppBadge?.(total).catch(() => {});
  else void nav.clearAppBadge?.().catch(() => {});
}
