import type { SupabaseClient } from "@supabase/supabase-js";
import { shouldRemindDocument } from "@/lib/documents";
import { messages } from "@/lib/push/messages";
import { adminClient, findSubscriptions, pushConfigError, riyadhDate, sendPush } from "@/lib/push/server";

/** Days before a warranty ends when we remind. */
const WARRANTY_DAYS = [30, 7, 1];
/** Days before a bill is due when we remind. */
const BILL_DAYS = [3, 0];

/**
 * Daily reminders, run by Vercel Cron (see vercel.json, 05:00 UTC = 8 AM Riyadh):
 * warranties ending in 30, 7 and 1 days, to-dos due today or overdue, bills due in
 * 3 days or today, home maintenance due today, and documents when their reminder
 * window opens, then 7 days, 1 day and on the day they expire.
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
  const result = { warranties: 0, todos: 0, bills: 0, maintenance: 0, documents: 0, sent: 0 };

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

  // Bills due in 3 days and today -------------------------------------------------
  const billDates = new Map(BILL_DAYS.map((d) => [riyadhDate(d), d]));
  const { data: bills, error: bErr } = await admin
    .from("bills")
    .select("id, household_id, name, amount, next_due")
    .eq("active", true)
    .in("next_due", [...billDates.keys()]);
  if (bErr) return Response.json({ ok: false, error: bErr.message }, { status: 500 });

  for (const b of bills ?? []) {
    const days = billDates.get(b.next_due)!;
    if (!(await claim(admin, `bill:${b.id}:${b.next_due}:${days}`))) continue;
    const subs = await findSubscriptions(admin, b.household_id, "home");
    const amount = b.amount != null ? `${Number(b.amount).toFixed(2)} SAR` : null;
    const r = await sendPush(admin, subs, (l) => messages.billDue(l, b.name, days, amount));
    result.bills++;
    result.sent += r.sent;
  }

  // Maintenance due today: one summary per household -------------------------------
  const { data: tasks, error: mErr } = await admin
    .from("maintenance_tasks")
    .select("id, household_id, title, next_due")
    .eq("next_due", today);
  if (mErr) return Response.json({ ok: false, error: mErr.message }, { status: 500 });

  const dueTasks = new Map<string, string[]>();
  for (const m of tasks ?? []) {
    if (!(await claim(admin, `maintenance:${m.id}:${m.next_due}`))) continue;
    dueTasks.set(m.household_id, [...(dueTasks.get(m.household_id) ?? []), m.title]);
  }
  for (const [householdId, titles] of dueTasks) {
    const subs = await findSubscriptions(admin, householdId, "home");
    const r = await sendPush(admin, subs, (l) => messages.maintenanceDue(l, titles));
    result.maintenance += titles.length;
    result.sent += r.sent;
  }

  // Documents and renewals --------------------------------------------------------
  const { data: docs, error: dErr } = await admin
    .from("documents")
    .select("id, household_id, title, holder, expiry_date, remind_days")
    .gte("expiry_date", today)
    .lte("expiry_date", riyadhDate(365));
  // Logged instead of failing the run, so the reminders above still count before migration 0060 runs.
  if (dErr) console.error("documents reminders", dErr.message);

  for (const d of docs ?? []) {
    const days = Math.round((Date.parse(d.expiry_date) - Date.parse(today)) / 86_400_000);
    if (!shouldRemindDocument(days, d.remind_days)) continue;
    if (!(await claim(admin, `document:${d.id}:${d.expiry_date}:${days}`))) continue;
    const subs = await findSubscriptions(admin, d.household_id, "home");
    const r = await sendPush(admin, subs, (l) => messages.documentExpiring(l, d.title, d.holder, days));
    result.documents++;
    result.sent += r.sent;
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
