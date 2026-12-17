import type { SupabaseClient } from "@supabase/supabase-js";
import { reminderBadgeCount } from "@/lib/badge-count";
import { riyadhDate } from "./server";

/** Unread chat messages for one person (sent by others after they last read). */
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
    .neq("sender", userId);
  if (read?.last_read_at) q = q.gt("created_at", read.last_read_at);
  const { count } = await q;
  return count ?? 0;
}

/** Things due today or overdue for one person (see reminderBadgeCount). */
export async function remindersDue(admin: SupabaseClient, householdId: string, userId: string): Promise<number> {
  const today = riyadhDate();
  const [todos, bills, maintenance] = await Promise.all([
    admin.from("todos").select("done, due_date, assignee").eq("household_id", householdId).eq("done", false).lte("due_date", today),
    admin.from("bills").select("active, next_due").eq("household_id", householdId).eq("active", true).lte("next_due", today),
    admin.from("maintenance_tasks").select("next_due").eq("household_id", householdId).lte("next_due", today),
  ]);
  return reminderBadgeCount(
    { todos: todos.data ?? [], bills: bills.data ?? [], maintenance: maintenance.data ?? [] },
    userId,
    today,
  );
}

/** The full app icon number a push should carry: unread chat plus things due. */
export async function appBadge(admin: SupabaseClient, householdId: string, userId: string): Promise<number> {
  const [chat, due] = await Promise.all([chatUnread(admin, householdId, userId), remindersDue(admin, householdId, userId)]);
  return chat + due;
}
