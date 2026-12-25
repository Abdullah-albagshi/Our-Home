import { after } from "next/server";
import { isRinging } from "@/lib/chat-types";
import { ringHousehold } from "@/lib/push/call";
import { messages } from "@/lib/push/messages";
import { notify } from "@/lib/push/notify";
import { adminClient, pushConfigError } from "@/lib/push/server";

// A call keeps ringing for up to 40 seconds after the response is sent.
export const maxDuration = 60;

/**
 * Tells the rest of the household about something the signed-in user just did.
 * Each one is saved in the recipients' notifications center and pushed to their
 * devices with their app icon number (see src/lib/push/notify.ts).
 *
 *   POST /api/push/notify
 *   Authorization: Bearer <Supabase access token>
 *   { "event": "grocery_added", "names": ["Milk", "Eggs"] }
 *   { "event": "todo_assigned", "todoId": "…" }
 *   { "event": "todo_done", "todoId": "…" }
 *   { "event": "shopping_started" }        // shopping mode opened
 *   { "event": "chat_message", "messageId": "…" }   // to the others
 *   { "event": "chat_approval", "messageId": "…" }  // to whoever asked "is this OK?"
 *   { "event": "chat_call", "messageId": "…" }      // rings the others until answered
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
      return Response.json({
        ok: true,
        ...(await notify(admin, householdId, { kind: "test", onlyUsers: [userId], badge: false }, messages.test)),
      });
    }

    case "grocery_added": {
      const names = (Array.isArray(body.names) ? body.names : [])
        .filter((n): n is string => typeof n === "string" && n.trim() !== "")
        .map((n) => n.trim().slice(0, 80))
        .slice(0, 20);
      if (!names.length) return Response.json({ ok: true, sent: 0 });
      const r = await notify(admin, householdId, { kind: "groceries", exceptUser: userId }, (l) => messages.groceryAdded(l, who, names));
      return Response.json({ ok: true, ...r });
    }

    case "shopping_started": {
      const r = await notify(admin, householdId, { kind: "groceries", exceptUser: userId }, (l) => messages.shoppingStarted(l, who));
      return Response.json({ ok: true, ...r });
    }

    case "todo_assigned":
    case "todo_done": {
      if (typeof body.todoId !== "string") return Response.json({ ok: false, error: "todoId missing" }, { status: 400 });
      const { data: todo } = await admin
        .from("todos")
        .select("title, assignee, created_by, household_id, is_private")
        .eq("id", body.todoId)
        .eq("household_id", householdId)
        .maybeSingle();
      if (!todo) return Response.json({ ok: false, error: "Not found" }, { status: 404 });
      // Personal to-dos only concern their owner, so nobody else hears about them.
      if (todo.is_private) return Response.json({ ok: true, sent: 0 });

      if (body.event === "todo_assigned") {
        // Assigned to someone else: tell them. For anyone: tell everyone else.
        if (todo.assignee === userId) return Response.json({ ok: true, sent: 0 });
        const to = todo.assignee ? { onlyUsers: [todo.assignee as string] } : { exceptUser: userId };
        const r = await notify(admin, householdId, { kind: "todos", ...to }, (l) => messages.todoAssigned(l, who, todo.title, !todo.assignee));
        return Response.json({ ok: true, ...r });
      }

      // Done: tell whoever asked for it, when that's someone else.
      if (!todo.created_by || todo.created_by === userId) return Response.json({ ok: true, sent: 0 });
      const r = await notify(admin, householdId, { kind: "todos", onlyUsers: [todo.created_by as string] }, (l) =>
        messages.todoDone(l, who, todo.title),
      );
      return Response.json({ ok: true, ...r });
    }

    case "chat_message":
    case "chat_approval": {
      if (typeof body.messageId !== "string") return Response.json({ ok: false, error: "messageId missing" }, { status: 400 });
      const { data: msg } = await admin
        .from("chat_messages")
        .select("sender, body, image_path, sticker, ref_label, needs_approval, approval, approved_by, created_at")
        .eq("id", body.messageId)
        .eq("household_id", householdId)
        .maybeSingle();
      if (!msg) return Response.json({ ok: false, error: "Not found" }, { status: 404 });

      if (body.event === "chat_approval") {
        // Tell whoever asked, once someone else has answered.
        if (!msg.approval || msg.approved_by !== userId || !msg.sender || msg.sender === userId)
          return Response.json({ ok: true, sent: 0 });
        const about = (msg.body as string | null) ?? (msg.ref_label as string | null);
        const r = await notify(admin, householdId, { kind: "chat", onlyUsers: [msg.sender as string] }, (l) =>
          messages.chatApproval(l, who, msg.approval === "approved", about),
        );
        return Response.json({ ok: true, ...r });
      }

      if (msg.sender !== userId) return Response.json({ ok: false, error: "Not your message" }, { status: 403 });
      // Dated at the message, so it starts out read for anyone already looking at the chat.
      const r = await notify(admin, householdId, { kind: "chat", exceptUser: userId, at: msg.created_at as string }, (l) =>
        messages.chatMessage(l, who, {
          body: msg.body as string | null,
          hasImage: !!msg.image_path,
          hasSticker: !!msg.sticker,
          refLabel: msg.ref_label as string | null,
          needsApproval: !!msg.needs_approval,
        }),
      );
      return Response.json({ ok: true, ...r });
    }

    case "chat_call": {
      if (typeof body.messageId !== "string") return Response.json({ ok: false, error: "messageId missing" }, { status: 400 });
      const { data: call } = await admin
        .from("chat_messages")
        .select("sender, call_status, created_at")
        .eq("id", body.messageId)
        .eq("household_id", householdId)
        .maybeSingle();
      if (!call) return Response.json({ ok: false, error: "Not found" }, { status: 404 });
      if (call.sender !== userId) return Response.json({ ok: false, error: "Not your call" }, { status: 403 });
      const at = call.created_at as string;
      if (!isRinging(call.call_status, at, Date.now())) return Response.json({ ok: true, sent: 0 });
      const { sent, failed, keepRinging } = await ringHousehold(admin, householdId, { id: body.messageId, caller: userId, who, at });
      if (keepRinging) after(() => keepRinging().catch((e) => console.error("call ring failed", (e as Error).message)));
      return Response.json({ ok: true, sent, failed });
    }

    default:
      return Response.json({ ok: false, error: "Unknown event" }, { status: 400 });
  }
}
