import { adminClient, findSubscriptions, pushConfigError, sendPush } from "@/lib/push/server";
import { messages } from "@/lib/push/messages";

/**
 * Tells the rest of the household about something the signed-in user just did.
 *
 *   POST /api/push/notify
 *   Authorization: Bearer <Supabase access token>
 *   { "event": "grocery_added", "names": ["Milk", "Eggs"] }
 *   { "event": "todo_assigned", "todoId": "…" }
 *   { "event": "todo_done", "todoId": "…" }
 *   { "event": "shopping_started" }        // shopping mode opened
 *   { "event": "chat_message", "messageId": "…" }   // to the others, with their unread count as badge
 *   { "event": "chat_approval", "messageId": "…" }  // to whoever asked "is this OK?"
 *   { "event": "test" }                     // only to the caller's own devices
 */
export async function POST(request: Request) {
  const configError = pushConfigError();
  if (configError) return Response.json({ ok: false, error: configError }, { status: 503 });

  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();
  if (!token) return Response.json({ ok: false, error: "Not signed in" }, { status: 401 });

  const admin = adminClient();
  const { data: userData, error: userError } = await admin.auth.getUser(token);
  if (userError || !userData.user) return Response.json({ ok: false, error: "Not signed in" }, { status: 401 });
  const userId = userData.user.id;

  const { data: member } = await admin
    .from("members")
    .select("household_id, display_name")
    .eq("user_id", userId)
    .maybeSingle();
  if (!member) return Response.json({ ok: false, error: "No household" }, { status: 403 });
  const householdId = member.household_id as string;
  const who = (member.display_name as string) || "…";

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Body must be JSON" }, { status: 400 });
  }

  switch (body.event) {
    case "test": {
      const subs = await findSubscriptions(admin, householdId, null, { onlyUsers: [userId] });
      return Response.json({ ok: true, ...(await sendPush(admin, subs, messages.test)) });
    }

    case "grocery_added": {
      const names = (Array.isArray(body.names) ? body.names : [])
        .filter((n): n is string => typeof n === "string" && n.trim() !== "")
        .map((n) => n.trim().slice(0, 80))
        .slice(0, 20);
      if (!names.length) return Response.json({ ok: true, sent: 0 });
      const subs = await findSubscriptions(admin, householdId, "groceries", { exceptUser: userId });
      return Response.json({ ok: true, ...(await sendPush(admin, subs, (l) => messages.groceryAdded(l, who, names))) });
    }

    case "shopping_started": {
      const subs = await findSubscriptions(admin, householdId, "groceries", { exceptUser: userId });
      return Response.json({ ok: true, ...(await sendPush(admin, subs, (l) => messages.shoppingStarted(l, who))) });
    }

    case "todo_assigned":
    case "todo_done": {
      if (typeof body.todoId !== "string") return Response.json({ ok: false, error: "todoId missing" }, { status: 400 });
      const { data: todo } = await admin
        .from("todos")
        .select("title, assignee, created_by, household_id")
        .eq("id", body.todoId)
        .eq("household_id", householdId)
        .maybeSingle();
      if (!todo) return Response.json({ ok: false, error: "Not found" }, { status: 404 });

      if (body.event === "todo_assigned") {
        // Assigned to someone else: tell them. For anyone: tell everyone else.
        if (todo.assignee === userId) return Response.json({ ok: true, sent: 0 });
        const subs = todo.assignee
          ? await findSubscriptions(admin, householdId, "todos", { onlyUsers: [todo.assignee] })
          : await findSubscriptions(admin, householdId, "todos", { exceptUser: userId });
        return Response.json({
          ok: true,
          ...(await sendPush(admin, subs, (l) => messages.todoAssigned(l, who, todo.title, !todo.assignee))),
        });
      }

      // Done: tell whoever asked for it, when that's someone else.
      if (!todo.created_by || todo.created_by === userId) return Response.json({ ok: true, sent: 0 });
      const subs = await findSubscriptions(admin, householdId, "todos", { onlyUsers: [todo.created_by] });
      return Response.json({ ok: true, ...(await sendPush(admin, subs, (l) => messages.todoDone(l, who, todo.title))) });
    }

    case "chat_message":
    case "chat_approval": {
      if (typeof body.messageId !== "string") return Response.json({ ok: false, error: "messageId missing" }, { status: 400 });
      const { data: msg } = await admin
        .from("chat_messages")
        .select("sender, body, image_path, ref_label, needs_approval, approval, approved_by")
        .eq("id", body.messageId)
        .eq("household_id", householdId)
        .maybeSingle();
      if (!msg) return Response.json({ ok: false, error: "Not found" }, { status: 404 });

      if (body.event === "chat_approval") {
        // Tell whoever asked, once someone else has answered.
        if (!msg.approval || msg.approved_by !== userId || !msg.sender || msg.sender === userId)
          return Response.json({ ok: true, sent: 0 });
        const subs = await findSubscriptions(admin, householdId, "chat", { onlyUsers: [msg.sender] });
        const about = (msg.body as string | null) ?? (msg.ref_label as string | null);
        return Response.json({
          ok: true,
          ...(await sendPush(admin, subs, (l) => messages.chatApproval(l, who, msg.approval === "approved", about))),
        });
      }

      if (msg.sender !== userId) return Response.json({ ok: false, error: "Not your message" }, { status: 403 });
      const subs = await findSubscriptions(admin, householdId, "chat", { exceptUser: userId });
      // Each person's phones get their own unread count for the app icon badge.
      const byUser = new Map<string, typeof subs>();
      for (const s of subs) byUser.set(s.user_id, [...(byUser.get(s.user_id) ?? []), s]);
      let sent = 0;
      let failed = 0;
      for (const [recipient, userSubs] of byUser) {
        const { data: read } = await admin
          .from("chat_reads")
          .select("last_read_at")
          .eq("household_id", householdId)
          .eq("user_id", recipient)
          .maybeSingle();
        let unread = admin
          .from("chat_messages")
          .select("id", { count: "exact", head: true })
          .eq("household_id", householdId)
          .neq("sender", recipient)
          .is("deleted_at", null);
        if (read?.last_read_at) unread = unread.gt("created_at", read.last_read_at);
        const { count } = await unread;
        const r = await sendPush(admin, userSubs, (l) => ({
          ...messages.chatMessage(l, who, {
            body: msg.body as string | null,
            hasImage: !!msg.image_path,
            refLabel: msg.ref_label as string | null,
            needsApproval: !!msg.needs_approval,
          }),
          badge: count ?? undefined,
        }));
        sent += r.sent;
        failed += r.failed;
      }
      return Response.json({ ok: true, sent, failed });
    }

    default:
      return Response.json({ ok: false, error: "Unknown event" }, { status: 400 });
  }
}
