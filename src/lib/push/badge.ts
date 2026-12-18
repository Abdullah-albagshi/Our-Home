import type { SupabaseClient } from "@supabase/supabase-js";
import { BADGE_WINDOW, reminderBadgeCount } from "@/lib/badge-count";
import type { PushLocale, PushPayload } from "./messages";
import { riyadhDate, sendPush, type Subscription } from "./server";

/** Unread chat messages for one person (sent by others after they last read, not deleted). */
export async function chatUnread(admin: SupabaseClient, householdId: string, userId: string): Promise<number> {
  const { data: read } = await admin
    .from("chat_reads")
    .select("last_read_at")
    .eq("household_id", householdId)
    .eq("user_id", userId)
    .maybeSingle();
  let q = admin
    .from("chat_messages")
    .select("id", { count: "exact", head: true })
    .eq("household_id", householdId)
    .neq("sender", userId)
    .is("deleted_at", null);
  if (read?.last_read_at) q = q.gt("created_at", read.last_read_at);
  const { count } = await q;
  return count ?? 0;
}

/** Everything that needs attention for one person (see reminderBadgeCount). */
export async function remindersDue(admin: SupabaseClient, householdId: string, userId: string): Promise<number> {
  const today = riyadhDate();
  const h = householdId;
  const [todos, bills, maintenance, warranties, documents, pantry, groceries] = await Promise.all([
    admin.from("todos").select("done, due_date, assignee").eq("household_id", h).eq("done", false).lte("due_date", today),
    admin.from("bills").select("active, next_due").eq("household_id", h).eq("active", true).lte("next_due", today),
    admin.from("maintenance_tasks").select("next_due").eq("household_id", h).lte("next_due", today),
    admin.from("warranties").select("end_date").eq("household_id", h).gte("end_date", today).lte("end_date", riyadhDate(BADGE_WINDOW.warranties)),
    admin
      .from("documents")
      .select("expiry_date")
      .eq("household_id", h)
      .gte("expiry_date", riyadhDate(-BADGE_WINDOW.documentsBehind))
      .lte("expiry_date", riyadhDate(BADGE_WINDOW.documentsAhead)),
    admin.from("pantry_items").select("expires_on, quantity").eq("household_id", h).gte("expires_on", today).lte("expires_on", riyadhDate(BADGE_WINDOW.pantry)),
    admin.from("grocery_items").select("checked, priority, archived_at").eq("household_id", h).eq("checked", false).is("archived_at", null).eq("priority", 2),
  ]);
  return reminderBadgeCount(
    {
      todos: todos.data ?? [],
      bills: bills.data ?? [],
      maintenance: maintenance.data ?? [],
      warranties: warranties.data ?? [],
      documents: documents.data ?? [],
      pantry: pantry.data ?? [],
      groceries: groceries.data ?? [],
    },
    userId,
    today,
  );
}

/** The full app icon number a push should carry: unread chat plus things due. */
export async function appBadge(admin: SupabaseClient, householdId: string, userId: string): Promise<number> {
  const [chat, due] = await Promise.all([chatUnread(admin, householdId, userId), remindersDue(admin, householdId, userId)]);
  return chat + due;
}

/** sendPush, with each person's app icon number added to their notification. */
export async function sendPushWithBadge(
  admin: SupabaseClient,
  householdId: string,
  subs: Subscription[],
  build: (locale: PushLocale) => PushPayload,
) {
  const counts = new Map<string, number>();
  await Promise.all(
    [...new Set(subs.map((s) => s.user_id))].map(async (u) =>
      counts.set(u, await appBadge(admin, householdId, u).catch(() => 0)),
    ),
  );
  return sendPush(admin, subs, (l, s) => ({ ...build(l), badge: counts.get(s.user_id) }));
}
