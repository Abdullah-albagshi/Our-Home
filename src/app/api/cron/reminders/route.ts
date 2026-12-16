import type { SupabaseClient } from "@supabase/supabase-js";
import { messages } from "@/lib/push/messages";
import { adminClient, findSubscriptions, pushConfigError, riyadhDate, sendPush } from "@/lib/push/server";

/** Days before a warranty ends when we remind. */
const WARRANTY_DAYS = [30, 7, 1];

/**
 * Daily reminders, run by Vercel Cron (see vercel.json, 05:00 UTC = 8 AM Riyadh):
 * warranties ending in 30, 7 and 1 days, and to-dos due today or overdue.
 * Vercel sends `Authorization: Bearer $CRON_SECRET`.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  const configError = pushConfigError();
  if (configError) return Response.json({ ok: false, error: configError }, { status: 503 });

  const admin = adminClient();
  const today = riyadhDate();
  const result = { warranties: 0, todos: 0, sent: 0 };

  // Warranties ------------------------------------------------------------------
  const dates = new Map(WARRANTY_DAYS.map((d) => [riyadhDate(d), d]));
  const { data: warranties, error: wErr } = await admin
    .from("warranties")
    .select("id, household_id, product, end_date")
    .in("end_date", [...dates.keys()]);
  if (wErr) return Response.json({ ok: false, error: wErr.message }, { status: 500 });

  for (const w of warranties ?? []) {
    const days = dates.get(w.end_date)!;
    if (!(await claim(admin, `warranty:${w.id}:${days}`))) continue;
    const subs = await findSubscriptions(admin, w.household_id, "warranties");
    const r = await sendPush(admin, subs, (l) => messages.warrantyEnding(l, w.product, days));
    result.warranties++;
    result.sent += r.sent;
  }

  // To-dos: one summary per person (assigned to them, or to anyone) -----------------
  const { data: todos, error: tErr } = await admin
    .from("todos")
    .select("id, household_id, title, assignee, due_date")
    .eq("done", false)
    .lte("due_date", today);
  if (tErr) return Response.json({ ok: false, error: tErr.message }, { status: 500 });

  const fresh = [];
  for (const t of todos ?? []) {
    if (await claim(admin, `todo:${t.id}:${today}`)) fresh.push(t);
  }
  const byHousehold = new Map<string, typeof fresh>();
  for (const t of fresh) byHousehold.set(t.household_id, [...(byHousehold.get(t.household_id) ?? []), t]);
  for (const [householdId, items] of byHousehold) {
    const subs = await findSubscriptions(admin, householdId, "todos");
    for (const userId of new Set(subs.map((s) => s.user_id))) {
      const mine = items.filter((t) => !t.assignee || t.assignee === userId);
      if (!mine.length) continue;
      const overdue = mine.every((t) => t.due_date < today);
      const r = await sendPush(
        admin,
        subs.filter((s) => s.user_id === userId),
        (l) => messages.todoDue(l, mine.map((t) => t.title), overdue),
      );
      result.sent += r.sent;
    }
    result.todos += items.length;
  }

  return Response.json({ ok: true, date: today, ...result });
}

/** Records a reminder as sent. False when it was already sent before. */
async function claim(admin: SupabaseClient, key: string): Promise<boolean> {
  const { error } = await admin.from("reminder_log").insert({ key });
  if (!error) return true;
  if (error.code === "23505") return false;
  throw error;
}
