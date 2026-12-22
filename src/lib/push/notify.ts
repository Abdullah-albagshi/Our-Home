import type { SupabaseClient } from "@supabase/supabase-js";
import { appBadge } from "./badge";
import type { PushLocale, PushPayload } from "./messages";
import { adminClient, findSubscriptions, sendPush, type PushKind } from "./server";

export type NotificationKind = PushKind | "update" | "test";

/** Kinds with no switch of their own: they go to every device with notifications on. */
const UNSWITCHED: NotificationKind[] = ["update", "test"];
const switchFor = (kind: NotificationKind) => (UNSWITCHED.includes(kind) ? null : (kind as PushKind));

export interface NotifyOptions {
  /** Push switch the devices must have on. The notifications center records it either way. */
  kind: NotificationKind;
  onlyUsers?: string[];
  exceptUser?: string;
  /** Add each person's app icon number to their push (default true). */
  badge?: boolean;
  /** When it happened (defaults to now); chat uses the message's time. */
  at?: string;
  /** Shared badge lookup, so a job that sends many pushes counts each person once. */
  badgeFor?: (userId: string) => Promise<number>;
}

/** Members of a household, narrowed like findSubscriptions. */
export async function householdMembers(
  admin: SupabaseClient,
  householdId: string,
  opts: { onlyUsers?: string[]; exceptUser?: string } = {},
): Promise<string[]> {
  const { data, error } = await admin.from("members").select("user_id").eq("household_id", householdId);
  if (error) throw error;
  return (data as { user_id: string }[])
    .map((m) => m.user_id)
    .filter((u) => (!opts.onlyUsers || opts.onlyUsers.includes(u)) && u !== opts.exceptUser);
}

/**
 * Saves a notification in each person's notifications center, in both languages.
 * Best effort: a failure here never stops the push itself.
 */
export async function recordNotifications(
  admin: SupabaseClient,
  householdId: string,
  userIds: string[],
  kind: NotificationKind,
  build: (locale: PushLocale) => PushPayload,
  at?: string,
) {
  if (!userIds.length) return;
  const ar = build("ar");
  const en = build("en");
  const rows = userIds.map((user_id) => ({
    household_id: householdId,
    user_id,
    kind,
    title_ar: ar.title,
    body_ar: ar.body,
    title_en: en.title,
    body_en: en.body,
    url: en.url || ar.url,
    ...(at ? { created_at: at } : {}),
  }));
  const { error } = await admin.from("notifications").insert(rows);
  if (error) console.error("notifications insert failed", error.message);
}

/**
 * The one way the server tells people something: it goes into their notifications
 * center, and as a push to every device that has this kind switched on.
 */
export async function notify(
  admin: SupabaseClient,
  householdId: string,
  opts: NotifyOptions,
  build: (locale: PushLocale) => PushPayload,
): Promise<{ sent: number; failed: number }> {
  const people = await householdMembers(admin, householdId, opts);
  if (!people.length) return { sent: 0, failed: 0 };
  await recordNotifications(admin, householdId, people, opts.kind, build, opts.at);

  const subs = await findSubscriptions(admin, householdId, switchFor(opts.kind), { onlyUsers: people });
  if (!subs.length) return { sent: 0, failed: 0 };
  if (opts.badge === false) return sendPush(admin, subs, build);

  const badgeFor = opts.badgeFor ?? ((u: string) => appBadge(admin, householdId, u));
  const counts = new Map<string, number>();
  await Promise.all(
    [...new Set(subs.map((s) => s.user_id))].map(async (u) => counts.set(u, await badgeFor(u).catch(() => 0))),
  );
  return sendPush(admin, subs, (l, s) => ({ ...build(l), badge: counts.get(s.user_id) }));
}

/** notify() with its own admin client, for routes that don't have one. */
export function notifyHousehold(householdId: string, opts: NotifyOptions, build: (locale: PushLocale) => PushPayload) {
  return notify(adminClient(), householdId, opts, build);
}
