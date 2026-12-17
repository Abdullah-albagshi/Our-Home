/**
 * The number on the Home Screen app icon (Badging API; iPhone needs iOS 16.4+, the app
 * added to the Home Screen and notifications allowed). Each feature reports its own
 * count under a source name, e.g. "reminders" or "chat", and the icon shows the sum.
 */

const counts = new Map<string, number>();

export function setBadgeSource(source: string, count: number) {
  counts.set(source, Math.max(0, Math.floor(count) || 0));
  const total = [...counts.values()].reduce((a, b) => a + b, 0);
  if (typeof navigator === "undefined" || !("setAppBadge" in navigator)) return;
  const done = total > 0 ? navigator.setAppBadge(total) : navigator.clearAppBadge();
  // Refused without notification permission; the badge is a nicety, so stay quiet.
  done.catch(() => {});
}
