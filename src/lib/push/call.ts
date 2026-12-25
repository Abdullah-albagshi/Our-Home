import type { SupabaseClient } from "@supabase/supabase-js";
import { RING_MS } from "../chat-types";
import { appBadge } from "./badge";
import { messages, type ChatText } from "./messages";
import { householdMembers, recordNotifications } from "./notify";
import { findSubscriptions, sendPush } from "./server";

/**
 * Rings the rest of the household for an attention call. A web app can't ring like a
 * phone call while it is closed, so the notification is sent again every few seconds
 * until someone answers, the caller hangs up, or RING_MS passes; a "missed call"
 * notification closes it. It is saved in the notifications center once.
 */

const RING_EVERY_MS = 5_000;
/** What the caller wrote this recently is shown with the call. */
const SUBJECT_MS = 60 * 60_000;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** The caller's latest message before the call, so the call says what it's about. */
async function subjectOf(admin: SupabaseClient, householdId: string, caller: string, at: string): Promise<ChatText | null> {
  const { data } = await admin
    .from("chat_messages")
    .select("body, image_path, sticker, ref_label, needs_approval")
    .eq("household_id", householdId)
    .eq("sender", caller)
    .is("deleted_at", null)
    .is("call_status", null)
    .lt("created_at", at)
    .gt("created_at", new Date(Date.parse(at) - SUBJECT_MS).toISOString())
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data) return null;
  return {
    body: data.body as string | null,
    hasImage: !!data.image_path,
    hasSticker: !!data.sticker,
    refLabel: data.ref_label as string | null,
    needsApproval: !!data.needs_approval,
  };
}

/** Sends the first ring; `keepRinging` does the rest and should run after the response. */
export async function ringHousehold(
  admin: SupabaseClient,
  householdId: string,
  call: { id: string; caller: string; who: string; at: string },
): Promise<{ sent: number; failed: number; keepRinging: (() => Promise<void>) | null }> {
  const started = Date.now();
  const people = await householdMembers(admin, householdId, { exceptUser: call.caller });
  if (!people.length) return { sent: 0, failed: 0, keepRinging: null };
  const subject = await subjectOf(admin, householdId, call.caller, call.at);
  const [subs] = await Promise.all([
    findSubscriptions(admin, householdId, "chat", { onlyUsers: people }),
    recordNotifications(admin, householdId, people, "chat", (l) => messages.chatCalled(l, call.who, subject), call.at),
  ]);
  if (!subs.length) return { sent: 0, failed: 0, keepRinging: null };

  const badges = new Map<string, number>();
  await Promise.all(
    [...new Set(subs.map((s) => s.user_id))].map(async (u) => {
      const count = await appBadge(admin, householdId, u).catch(() => null);
      if (count !== null) badges.set(u, count);
    }),
  );
  // A ring that can't be delivered right away is dropped: the phone gets the missed call instead.
  const ring = () =>
    sendPush(admin, subs, (l, s) => ({ ...messages.chatCall(l, call.who, call.id, subject), badge: badges.get(s.user_id) }), {
      TTL: 10,
      urgency: "high",
    });
  const status = async () => {
    const { data } = await admin.from("chat_messages").select("call_status").eq("id", call.id).maybeSingle();
    return (data?.call_status as string | null | undefined) ?? null;
  };

  const first = await ring();
  const keepRinging = async () => {
    let state = await status();
    for (let n = 1; state === "ringing" && n * RING_EVERY_MS < RING_MS; n++) {
      await wait(Math.max(0, started + n * RING_EVERY_MS - Date.now()));
      state = await status();
      if (state === "ringing") await ring();
    }
    if (state === "ringing") {
      await wait(Math.max(0, started + RING_MS - Date.now()));
      state = await status();
    }
    // Still ringing here means nobody answered in time; "missed" means the caller hung up.
    if (state !== "ringing" && state !== "missed") return;
    await sendPush(admin, subs, (l, s) => ({
      ...messages.chatCallMissed(l, call.who, call.id, subject),
      badge: badges.get(s.user_id),
    }));
  };
  return { ...first, keepRinging };
}
