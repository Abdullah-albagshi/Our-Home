/** Notifications center rows and grouping (no browser or Supabase imports, so tests can load it). */

export interface AppNotification {
  id: string;
  household_id: string;
  user_id: string;
  kind: "groceries" | "todos" | "warranties" | "home" | "chat" | "update" | "test";
  title_ar: string;
  body_ar: string;
  title_en: string;
  body_en: string;
  url: string;
  created_at: string;
  read_at: string | null;
}

/**
 * The number on the bell. Chat is left out: the chat button next to it already
 * counts those, and reading the chat clears them here too.
 */
export function bellCount(list: AppNotification[]): number {
  return list.filter((n) => !n.read_at && n.kind !== "chat").length;
}

/** Local calendar day as YYYY-MM-DD. */
const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export interface NotificationGroup {
  /** "today", "yesterday", or the day as YYYY-MM-DD. */
  day: string;
  items: AppNotification[];
}

/** Newest first, grouped by day in the device's time zone. */
export function groupByDay(list: AppNotification[], now = new Date()): NotificationGroup[] {
  const today = dayKey(now);
  const yesterday = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  const groups: NotificationGroup[] = [];
  for (const n of [...list].sort((a, b) => b.created_at.localeCompare(a.created_at))) {
    const key = dayKey(new Date(n.created_at));
    const day = key === today ? "today" : key === yesterday ? "yesterday" : key;
    const last = groups[groups.length - 1];
    if (last?.day === day) last.items.push(n);
    else groups.push({ day, items: [n] });
  }
  return groups;
}

/** Only links inside the app are followed. */
export function safeUrl(url: string): string {
  return url.startsWith("/") && !url.startsWith("//") ? url : "/home";
}
