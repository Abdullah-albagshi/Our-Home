"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useUserId } from "./auth";
import { chatKeys, upsertMessage, type ChatMessage } from "./chat";
import type { CallStatus } from "./chat-types";
import { SILENT } from "./pending";
import { notifyHousehold } from "./push/client";
import { useHousehold } from "./queries";
import { db } from "./supabase";

/**
 * Attention calls: ring the other person's phone, with no voice or video. A call is a
 * chat message with a call_status, so both phones follow it over the chat's Realtime
 * channel. The server repeats the push while it rings (src/lib/push/call.ts).
 */

export function useStartCall() {
  const household = useHousehold();
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    meta: SILENT,
    mutationFn: async () => {
      const { data, error } = await db()
        .from("chat_messages")
        .insert({ household_id: household.id, sender: userId, call_status: "ringing" })
        .select("*")
        .single();
      if (error) throw error;
      const call = data as ChatMessage;
      upsertMessage(client, household.id, call);
      return notifyHousehold({ event: "chat_call", messageId: call.id });
    },
  });
}

export function useEndCall() {
  const household = useHousehold();
  const client = useQueryClient();
  const key = chatKeys.messages(household.id);
  const setStatus = (id: string, call_status: CallStatus) =>
    client.setQueryData<ChatMessage[]>(key, (old) => old?.map((m) => (m.id === id ? { ...m, call_status } : m)));
  return useMutation({
    meta: SILENT,
    mutationFn: async (v: { id: string; result: Exclude<CallStatus, "ringing"> }) => {
      const { data, error } = await db().rpc("end_chat_call", { p_message: v.id, p_result: v.result });
      if (error) throw error;
      return data as CallStatus;
    },
    onSuccess: (status, { id }) => setStatus(id, status),
    onError: () => client.invalidateQueries({ queryKey: key }),
  });
}

/** Clears this phone's "calling you" notifications once the call has been seen. */
export async function closeCallNotifications() {
  try {
    const reg = await navigator.serviceWorker?.getRegistration("/");
    for (const n of (await reg?.getNotifications()) ?? []) if (n.data?.callId) n.close();
  } catch {
    // Not every browser lets the app read its notifications.
  }
}
