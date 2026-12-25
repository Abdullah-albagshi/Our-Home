"use client";

import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef } from "react";
import { create } from "zustand";
import { setBadgeSource } from "./app-badge";
import { useUserId } from "./auth";
import { notifyHousehold } from "./push/client";
import { useHousehold } from "./queries";
import { db, RECEIPTS_BUCKET, supabase } from "./supabase";
import { countUnread, type ChatMessage, type ChatRead } from "./chat-types";
import { SILENT } from "./pending";

export { countUnread, type ChatMessage, type ChatRead };

/**
 * Household chat. Messages and read positions live in Postgres (chat_messages,
 * chat_reads) and arrive live through Realtime; "typing…" and "online" go over
 * a broadcast/presence channel and are never stored. AppShell keeps the channel
 * open on every page so the unread count and the app icon badge stay current.
 */

export const chatKeys = {
  messages: (householdId: string) => ["chat", householdId, "messages"] as const,
  reads: (householdId: string) => ["chat", householdId, "reads"] as const,
};

const PAGE = 300;

export function useChatMessages() {
  const household = useHousehold();
  return useQuery({
    queryKey: chatKeys.messages(household.id),
    queryFn: async () => {
      const { data, error } = await db()
        .from("chat_messages")
        .select("*")
        .eq("household_id", household.id)
        .order("created_at", { ascending: false })
        .limit(PAGE);
      if (error) throw error;
      return (data as ChatMessage[]).reverse();
    },
  });
}

export function useChatReads() {
  const household = useHousehold();
  return useQuery({
    queryKey: chatKeys.reads(household.id),
    queryFn: async () => {
      const { data, error } = await db().from("chat_reads").select("*").eq("household_id", household.id);
      if (error) throw error;
      return data as ChatRead[];
    },
  });
}

export function useChatUnread(): number {
  const userId = useUserId();
  const messages = useChatMessages();
  const reads = useChatReads();
  return useMemo(
    () => countUnread(messages.data ?? [], reads.data ?? [], userId),
    [messages.data, reads.data, userId],
  );
}

// ---------------------------------------------------------------- live state

interface LiveState {
  /** userId → time their "typing…" expires. */
  typing: Record<string, number>;
  /** Members with the app open, and whether they're on the chat screen. */
  online: Record<string, { inChat: boolean }>;
  /** This phone is showing the chat screen. */
  inChat: boolean;
  setTyping: (userId: string, on: boolean) => void;
  setOnline: (o: LiveState["online"]) => void;
  setInChat: (v: boolean) => void;
  /** Sends this user's typing state to the others (set by the sync hook). */
  sendTyping: (on: boolean) => void;
}

export const useChatLive = create<LiveState>((set) => ({
  typing: {},
  online: {},
  inChat: false,
  setTyping: (userId, on) =>
    set((s) => {
      const typing = { ...s.typing };
      if (on) typing[userId] = Date.now() + 6_000;
      else delete typing[userId];
      return { typing };
    }),
  setOnline: (online) => set({ online }),
  setInChat: (inChat) => set({ inChat }),
  sendTyping: () => {},
}));

export function upsertMessage(client: QueryClient, householdId: string, msg: ChatMessage) {
  client.setQueryData<ChatMessage[]>(chatKeys.messages(householdId), (old) => {
    if (!old) return old;
    const i = old.findIndex((m) => m.id === msg.id);
    if (i >= 0) {
      const next = old.slice();
      next[i] = { ...msg, localImage: msg.deleted_at ? undefined : old[i].localImage };
      return next;
    }
    return [...old, msg].sort((a, b) => a.created_at.localeCompare(b.created_at));
  });
}

/**
 * Mounted once in AppShell: live messages, read receipts, typing and online
 * status, a toast for new messages off the chat screen, and the icon badge.
 */
export function useChatSync(householdId: string, onIncoming?: (m: ChatMessage) => void) {
  const client = useQueryClient();
  const userId = useUserId();
  const inChat = useChatLive((s) => s.inChat);
  const channelRef = useRef<ReturnType<NonNullable<typeof supabase>["channel"]> | null>(null);
  const joined = useRef(false);
  const incoming = useRef(onIncoming);
  useEffect(() => {
    incoming.current = onIncoming;
  });

  useEffect(() => {
    if (!supabase || !userId) return;
    const filter = `household_id=eq.${householdId}`;
    const live = useChatLive.getState();
    const channel = supabase
      .channel(`chat:${householdId}`, { config: { presence: { key: userId }, broadcast: { self: false } } })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_messages", filter }, ({ new: row }) => {
        const msg = row as ChatMessage;
        upsertMessage(client, householdId, msg);
        if (msg.sender && msg.sender !== userId) {
          useChatLive.getState().setTyping(msg.sender, false);
          incoming.current?.(msg);
        }
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "chat_messages", filter }, ({ new: row }) =>
        upsertMessage(client, householdId, row as ChatMessage),
      )
      // Delete events can't be filtered by household; only the id comes through.
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "chat_messages" }, ({ old }) => {
        const id = (old as { id?: string }).id;
        if (!id) return;
        client.setQueryData<ChatMessage[]>(chatKeys.messages(householdId), (list) => list?.filter((m) => m.id !== id));
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "chat_reads", filter }, ({ new: row }) => {
        const read = row as ChatRead;
        if (!read?.user_id) return;
        client.setQueryData<ChatRead[]>(chatKeys.reads(householdId), (old) =>
          old ? [...old.filter((r) => r.user_id !== read.user_id), read] : old,
        );
      })
      .on("broadcast", { event: "typing" }, ({ payload }) => {
        const p = payload as { userId?: string; on?: boolean };
        if (p.userId && p.userId !== userId) useChatLive.getState().setTyping(p.userId, !!p.on);
      })
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState<{ inChat?: boolean }>();
        const online: LiveState["online"] = {};
        for (const [key, metas] of Object.entries(state)) {
          if (key === userId) continue;
          online[key] = { inChat: metas.some((m) => m.inChat) };
        }
        useChatLive.getState().setOnline(online);
      })
      .subscribe((status) => {
        joined.current = status === "SUBSCRIBED";
        if (joined.current) {
          void channel.track({ inChat: useChatLive.getState().inChat });
          // Catch up on anything sent while the channel was down.
          void client.invalidateQueries({ queryKey: ["chat", householdId] });
        }
      });
    channelRef.current = channel;
    useChatLive.setState({
      sendTyping: (on) => {
        if (joined.current) void channel.send({ type: "broadcast", event: "typing", payload: { userId, on } });
      },
    });
    return () => {
      joined.current = false;
      channelRef.current = null;
      useChatLive.setState({ sendTyping: live.sendTyping, online: {}, typing: {} });
      void supabase?.removeChannel(channel);
    };
  }, [client, householdId, userId]);

  useEffect(() => {
    if (channelRef.current && joined.current) void channelRef.current.track({ inChat });
  }, [inChat]);

  const unread = useChatUnread();
  useEffect(() => {
    setBadgeSource("chat", unread);
  }, [unread]);
}

/** Moves this user's read position up to the newest message (never back). */
export function useMarkChatRead() {
  const household = useHousehold();
  const userId = useUserId();
  const client = useQueryClient();
  const inFlight = useRef<string | null>(null);
  return (latest: string | undefined) => {
    if (!latest || !userId || inFlight.current === latest) return;
    const reads = client.getQueryData<ChatRead[]>(chatKeys.reads(household.id));
    const current = reads?.find((r) => r.user_id === userId)?.last_read_at;
    if (current && current >= latest) return;
    inFlight.current = latest;
    const row: ChatRead = { household_id: household.id, user_id: userId, last_read_at: latest };
    client.setQueryData<ChatRead[]>(chatKeys.reads(household.id), (old) =>
      old ? [...old.filter((r) => r.user_id !== userId), row] : [row],
    );
    void db()
      .from("chat_reads")
      .upsert(row)
      .then(({ error }) => {
        inFlight.current = null;
        if (error) void client.invalidateQueries({ queryKey: chatKeys.reads(household.id) });
      });
  };
}

// ---------------------------------------------------------------- sending

/** Shrinks phone photos (often 3–5 MB) to a JPEG of at most 1600px so they send fast. */
export async function shrinkImage(file: File, max = 1600): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * scale);
    const h = Math.round(bitmap.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.82));
    if (blob && blob.size < file.size) return blob;
  } catch {
    // Formats the browser can't draw are sent as they are.
  }
  return file;
}

export interface ChatDraft {
  body: string;
  image: File | null;
  ref: { kind: "grocery" | "todo"; id: string; label: string } | null;
  needsApproval: boolean;
  /** Sends a sticker on its own (no text, photo or link). */
  sticker?: string | null;
}

// Drafts of messages that are sending or failed, so a failed one can be retried.
const pendingDrafts = new Map<string, ChatDraft>();

export function useSendChat() {
  const household = useHousehold();
  const userId = useUserId();
  const client = useQueryClient();
  const key = chatKeys.messages(household.id);

  const send = useMutation({
    meta: SILENT,
    mutationFn: async ({ draft, tempId }: { draft: ChatDraft; tempId: string }) => {
      let imagePath: string | null = null;
      if (draft.image) {
        const blob = await shrinkImage(draft.image);
        const ext = blob.type === "image/jpeg" ? "jpg" : draft.image.name.split(".").pop() || "jpg";
        imagePath = `${household.id}/chat/${crypto.randomUUID()}.${ext}`;
        const up = await db().storage.from(RECEIPTS_BUCKET).upload(imagePath, blob, { contentType: blob.type || "image/jpeg" });
        if (up.error) throw up.error;
      }
      const { data, error } = await db()
        .from("chat_messages")
        .insert({
          household_id: household.id,
          sender: userId,
          body: draft.body.trim() || null,
          image_path: imagePath,
          grocery_id: draft.ref?.kind === "grocery" ? draft.ref.id : null,
          todo_id: draft.ref?.kind === "todo" ? draft.ref.id : null,
          ref_label: draft.ref?.label.slice(0, 200) ?? null,
          needs_approval: draft.needsApproval,
          ...(draft.sticker ? { sticker: draft.sticker } : {}),
        })
        .select("*")
        .single();
      if (error) throw error;
      return { msg: data as ChatMessage, tempId };
    },
    onMutate: ({ draft, tempId }) => {
      pendingDrafts.set(tempId, draft);
      const previous = client.getQueryData<ChatMessage[]>(key)?.find((m) => m.id === tempId);
      if (previous) {
        client.setQueryData<ChatMessage[]>(key, (old) =>
          old?.map((m) => (m.id === tempId ? { ...m, status: "sending" as const } : m)),
        );
        return;
      }
      const optimistic: ChatMessage = {
        id: tempId,
        household_id: household.id,
        sender: userId,
        body: draft.body.trim() || null,
        image_path: null,
        grocery_id: draft.ref?.kind === "grocery" ? draft.ref.id : null,
        todo_id: draft.ref?.kind === "todo" ? draft.ref.id : null,
        ref_label: draft.ref?.label ?? null,
        needs_approval: draft.needsApproval,
        sticker: draft.sticker ?? null,
        approval: null,
        approved_by: null,
        approved_at: null,
        created_at: new Date().toISOString(),
        status: "sending",
        localImage: draft.image ? URL.createObjectURL(draft.image) : undefined,
      };
      client.setQueryData<ChatMessage[]>(key, (old) => [...(old ?? []), optimistic]);
    },
    onSuccess: ({ msg, tempId }) => {
      pendingDrafts.delete(tempId);
      client.setQueryData<ChatMessage[]>(key, (old) => {
        const temp = old?.find((m) => m.id === tempId);
        const rest = (old ?? []).filter((m) => m.id !== tempId && m.id !== msg.id);
        return [...rest, { ...msg, localImage: temp?.localImage }].sort((a, b) => a.created_at.localeCompare(b.created_at));
      });
      void notifyHousehold({ event: "chat_message", messageId: msg.id });
    },
    onError: (_err, { tempId }) => {
      client.setQueryData<ChatMessage[]>(key, (old) =>
        old?.map((m) => (m.id === tempId ? { ...m, status: "failed" as const } : m)),
      );
    },
  });

  return {
    send: (draft: ChatDraft) => send.mutate({ draft, tempId: `temp-${crypto.randomUUID()}` }),
    retry: (tempId: string) => {
      const draft = pendingDrafts.get(tempId);
      if (draft) send.mutate({ draft, tempId });
    },
    /** Drops a failed message from the list. */
    discard: (tempId: string) => {
      pendingDrafts.delete(tempId);
      client.setQueryData<ChatMessage[]>(key, (old) => old?.filter((m) => m.id !== tempId));
    },
  };
}

export function useAnswerApproval() {
  const household = useHousehold();
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (v: { id: string; verdict: "approved" | "rejected" }) => {
      const { error } = await db().rpc("answer_chat_approval", { p_message: v.id, p_verdict: v.verdict });
      if (error) throw error;
      void notifyHousehold({ event: "chat_approval", messageId: v.id });
    },
    onMutate: (v) =>
      client.setQueryData<ChatMessage[]>(chatKeys.messages(household.id), (old) =>
        old?.map((m) =>
          m.id === v.id ? { ...m, approval: v.verdict, approved_by: userId, approved_at: new Date().toISOString() } : m,
        ),
      ),
    onError: () => client.invalidateQueries({ queryKey: chatKeys.messages(household.id) }),
  });
}

export function useDeleteChatMessage() {
  const household = useHousehold();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (m: ChatMessage) => {
      const { data: imagePath, error } = await db().rpc("delete_chat_message", { p_message: m.id });
      if (error) throw error;
      if (imagePath) await db().storage.from(RECEIPTS_BUCKET).remove([imagePath as string]);
    },
    onMutate: (m) =>
      client.setQueryData<ChatMessage[]>(chatKeys.messages(household.id), (old) =>
        old?.map((x) =>
          x.id === m.id
            ? {
                ...x,
                body: null,
                image_path: null,
                sticker: null,
                localImage: undefined,
                grocery_id: null,
                todo_id: null,
                ref_label: null,
                needs_approval: false,
                approval: null,
                deleted_at: new Date().toISOString(),
              }
            : x,
        ),
      ),
    onError: () => client.invalidateQueries({ queryKey: chatKeys.messages(household.id) }),
  });
}

export function useEditChatMessage() {
  const household = useHousehold();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (v: { id: string; body: string }) => {
      const { error } = await db().rpc("edit_chat_message", { p_message: v.id, p_body: v.body });
      if (error) throw error;
    },
    onMutate: (v) =>
      client.setQueryData<ChatMessage[]>(chatKeys.messages(household.id), (old) =>
        old?.map((m) => (m.id === v.id ? { ...m, body: v.body.trim() || null, edited_at: new Date().toISOString() } : m)),
      ),
    onError: () => client.invalidateQueries({ queryKey: chatKeys.messages(household.id) }),
  });
}

// "Delete for me": hidden on this phone only.
const HIDDEN_KEY = "chat.hidden";

export function hiddenChatIds(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(HIDDEN_KEY) ?? "[]") as string[]);
  } catch {
    return new Set();
  }
}

export function hideChatMessage(id: string) {
  const ids = [...hiddenChatIds(), id].slice(-500);
  localStorage.setItem(HIDDEN_KEY, JSON.stringify(ids));
}
