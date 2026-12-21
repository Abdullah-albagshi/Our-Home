import type { SupabaseClient } from "@supabase/supabase-js";
import { isTodoFor, type TodoOwner } from "@/lib/badge-count";
import { appBadge } from "@/lib/push/badge";
import { messages, type PushLocale, type PushPayload } from "@/lib/push/messages";
import { householdMembers, notify, type NotifyOptions } from "@/lib/push/notify";
import { adminClient, pushConfigError, riyadhDate } from "@/lib/push/server";
import { daysBetween, DEFAULT_REMINDERS, REMIND_OPTIONS, shouldRemind } from "@/lib/reminders";

/** How far ahead to look: the longest lead time anyone can pick. */
const HORIZON = Math.max(...REMIND_OPTIONS);

/**
 * Daily reminders, run by Vercel Cron (see vercel.json, 05:00 UTC = 8 AM Riyadh).
 * Every warranty, document, bill, upkeep task, pantry item and to-do has its own list of
 * lead times (`remind_offsets`, e.g. 30 and 7 days before); a push goes out on each of
 * those days. Overdue to-dos also remind every morning.
 * Each push carries the person's app icon number (see src/lib/push/badge.ts), and every
 * reminder is also saved in the notifications center (src/lib/push/notify.ts).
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
  // Recurring groceries due today go on the list before anyone opens the app.
  const restock = await admin.rpc("restock_all_recurring_groceries");
  const restocked = restock.error ? 0 : Number(restock.data ?? 0);
  // Repeating to-dos due today go on the list too, so this morning's reminders include them.
  const repeated = await admin.rpc("restock_all_recurring_todos");
  const repeatedTodos = repeated.error ? 0 : Number(repeated.data ?? 0);

  const today = riyadhDate();
  const until = riyadhDate(HORIZON);
  const result = { restocked, repeatedTodos, warranties: 0, todos: 0, bills: 0, maintenance: 0, documents: 0, pantry: 0, sent: 0 };
  const daysTo = (date: string) => daysBetween(today, date);

  // Everything the reminders need, read up front ------------------------------------
  const [warranties, todos, bills, tasks, docs, pantry] = await Promise.all([
    admin.from("warranties").select("id, household_id, product, end_date, remind_offsets").gte("end_date", today).lte("end_date", until),
    admin
      .from("todos")
      .select("id, household_id, title, assignee, due_date, done, remind_offsets, is_private, created_by").eq("done", false).lte("due_date", until),
    admin.from("bills").select("id, household_id, name, amount, next_due, active, remind_offsets").eq("active", true).lte("next_due", until),
    admin.from("maintenance_tasks").select("id, household_id, title, next_due, remind_offsets").lte("next_due", until),
    admin.from("documents").select("id, household_id, title, holder, expiry_date, remind_offsets").gte("expiry_date", today).lte("expiry_date", until),
    admin.from("pantry_items").select("id, household_id, name, quantity, expires_on, remind_offsets").gte("expires_on", today).lte("expires_on", until),
  ]);
  const failed = [warranties, todos, bills, tasks, docs, pantry].find((r) => r.error)?.error;
  if (failed) return Response.json({ ok: false, error: failed.message }, { status: 500 });

  // App icon number per person: everything that needs attention plus unread chat.
  const badges = new Map<string, Promise<number>>();
  const badgeFor = (householdId: string, userId: string) => {
    const k = `${householdId}:${userId}`;
    if (!badges.has(k)) badges.set(k, appBadge(admin, householdId, userId).catch(() => 0));
    return badges.get(k)!;
  };
  const send = async (
    householdId: string,
    opts: Pick<NotifyOptions, "kind" | "onlyUsers">,
    build: (l: PushLocale) => PushPayload,
  ) => {
    const r = await notify(admin, householdId, { ...opts, badgeFor: (u) => badgeFor(householdId, u) }, build);
    result.sent += r.sent;
  };

  // Warranties ------------------------------------------------------------------
  for (const w of warranties.data ?? []) {
    const days = daysTo(w.end_date);
    if (!shouldRemind(days, w.remind_offsets ?? DEFAULT_REMINDERS.warranties)) continue;
    if (!(await claim(admin, `warranty:${w.id}:${w.end_date}:${days}`))) continue;
    await send(w.household_id, { kind: "warranties" }, (l) => messages.warrantyEnding(l, w.product, days));
    result.warranties++;
  }

  // To-dos: per person (assigned to them, or to anyone), one push for due today or
  // overdue, one for coming up ------------------------------------------------------
  const dueNow = [];
  const upcoming = [];
  for (const t of todos.data ?? []) {
    if (!t.due_date) continue;
    const days = daysTo(t.due_date);
    const offsets = t.remind_offsets ?? DEFAULT_REMINDERS.todos;
    if (days < 0 || (days === 0 && shouldRemind(0, offsets))) {
      if (await claim(admin, `todo:${t.id}:${today}`)) dueNow.push(t);
    } else if (days > 0 && shouldRemind(days, offsets)) {
      if (await claim(admin, `todo:${t.id}:${t.due_date}:${days}`)) upcoming.push({ ...t, days });
    }
  }
  const todoHouseholds = new Set([...dueNow, ...upcoming].map((t) => t.household_id));
  for (const householdId of todoHouseholds) {
    for (const userId of await householdMembers(admin, householdId)) {
      const forMe = <T extends { household_id: string } & TodoOwner>(list: T[]) =>
        list.filter((t) => t.household_id === householdId && isTodoFor(t, userId));
      const mine = { kind: "todos" as const, onlyUsers: [userId] };
      const now = forMe(dueNow);
      if (now.length) {
        const overdue = now.every((t) => t.due_date! < today);
        await send(householdId, mine, (l) => messages.todoDue(l, now.map((t) => t.title), overdue));
      }
      const soon = forMe(upcoming).sort((a, b) => a.days - b.days);
      if (soon.length) await send(householdId, mine, (l) => messages.todoUpcoming(l, soon));
    }
  }
  result.todos = dueNow.length + upcoming.length;

  // Bills ---------------------------------------------------------------------------
  for (const b of bills.data ?? []) {
    const days = daysTo(b.next_due);
    if (!shouldRemind(days, b.remind_offsets ?? DEFAULT_REMINDERS.bills)) continue;
    if (!(await claim(admin, `bill:${b.id}:${b.next_due}:${days}`))) continue;
    const amount = b.amount != null ? `${Number(b.amount).toFixed(2)} SAR` : null;
    await send(b.household_id, { kind: "home" }, (l) => messages.billDue(l, b.name, days, amount));
    result.bills++;
  }

  // Home upkeep: one summary per household for today, one push each when coming up ------
  const dueToday = new Map<string, string[]>();
  for (const m of tasks.data ?? []) {
    const days = daysTo(m.next_due);
    if (!shouldRemind(days, m.remind_offsets ?? DEFAULT_REMINDERS.maintenance)) continue;
    if (days === 0) {
      if (!(await claim(admin, `maintenance:${m.id}:${m.next_due}`))) continue;
      dueToday.set(m.household_id, [...(dueToday.get(m.household_id) ?? []), m.title]);
    } else {
      if (!(await claim(admin, `maintenance:${m.id}:${m.next_due}:${days}`))) continue;
      await send(m.household_id, { kind: "home" }, (l) => messages.maintenanceSoon(l, m.title, days));
      result.maintenance++;
    }
  }
  for (const [householdId, titles] of dueToday) {
    await send(householdId, { kind: "home" }, (l) => messages.maintenanceDue(l, titles));
    result.maintenance += titles.length;
  }

  // Documents and renewals ------------------------------------------------------------
  for (const d of docs.data ?? []) {
    const days = daysTo(d.expiry_date);
    if (!shouldRemind(days, d.remind_offsets ?? DEFAULT_REMINDERS.documents)) continue;
    if (!(await claim(admin, `document:${d.id}:${d.expiry_date}:${days}`))) continue;
    await send(d.household_id, { kind: "home" }, (l) => messages.documentExpiring(l, d.title, d.holder, days));
    result.documents++;
  }

  // Pantry: one summary per household and number of days ---------------------------------
  const expiring = new Map<string, { householdId: string; days: number; names: string[] }>();
  for (const p of pantry.data ?? []) {
    if (p.quantity != null && Number(p.quantity) <= 0) continue;
    const days = daysTo(p.expires_on);
    if (!shouldRemind(days, p.remind_offsets ?? DEFAULT_REMINDERS.pantry)) continue;
    if (!(await claim(admin, `pantry:${p.id}:${p.expires_on}:${days}`))) continue;
    const k = `${p.household_id}:${days}`;
    expiring.set(k, { householdId: p.household_id, days, names: [...(expiring.get(k)?.names ?? []), p.name] });
  }
  for (const { householdId, days, names } of expiring.values()) {
    await send(householdId, { kind: "home" }, (l) => messages.pantryExpiring(l, names, days));
    result.pantry += names.length;
  }

  // The notifications center keeps 90 days of history.
  await admin.from("notifications").delete().lt("created_at", new Date(Date.now() - 90 * 86_400_000).toISOString());

  return Response.json({ ok: true, date: today, ...result });
}

/** Records a reminder as sent. False when it was already sent before. */
async function claim(admin: SupabaseClient, key: string): Promise<boolean> {
  const { error } = await admin.from("reminder_log").insert({ key });
  if (!error) return true;
  if (error.code === "23505") return false;
  throw error;
}
