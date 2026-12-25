"use client";

import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef } from "react";
import { useUserId } from "./auth";
import { bellCount, type AppNotification } from "./notification-types";
import { db, supabase } from "./supabase";
import { SILENT } from "./pending";

export { bellCount, groupByDay, safeUrl, type AppNotification } from "./notification-types";

/**
 * Notifications center. The server saves every notification it sends (see
 * src/lib/push/notify.ts) in `notifications`, one row per person, so the list is the
 * same on all of a person's devices. AppShell keeps it live through Realtime.
 */

const LIMIT = 150;
export const notificationKeys = { list: (userId: string | null) => ["notifications", userId] as const };

export function useNotifications() {
  const userId = useUserId();
  return useQuery({
    queryKey: notificationKeys.list(userId),
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await db()
        .from("notifications")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(LIMIT);
      if (error) throw error;
      return data as AppNotification[];
    },
  });
}

export function useBellCount(): number {
  const list = useNotifications().data;
  return useMemo(() => bellCount(list ?? []), [list]);
}

function patch(client: QueryClient, userId: string | null, fn: (list: AppNotification[]) => AppNotification[]) {
  client.setQueryData<AppNotification[]>(notificationKeys.list(userId), (old) => (old ? fn(old) : old));
}

/** Mounted once in AppShell. `onIncoming` runs for each new notification. */
export function useNotificationsSync(onIncoming?: (n: AppNotification) => void) {
  const client = useQueryClient();
  const userId = useUserId();
  const incoming = useRef(onIncoming);
  useEffect(() => {
    incoming.current = onIncoming;
  });

  useEffect(() => {
    if (!supabase || !userId) return;
    const filter = `user_id=eq.${userId}`;
    const channel = supabase
      .channel(`notifications:${userId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter }, ({ new: row }) => {
        const n = row as AppNotification;
        patch(client, userId, (list) => [n, ...list.filter((x) => x.id !== n.id)]);
        if (!n.read_at) incoming.current?.(n);
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "notifications", filter }, ({ new: row }) => {
        const n = row as AppNotification;
        patch(client, userId, (list) => list.map((x) => (x.id === n.id ? n : x)));
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "notifications" }, ({ old }) => {
        const id = (old as { id?: string }).id;
        if (id) patch(client, userId, (list) => list.filter((x) => x.id !== id));
      })
      .subscribe((status) => {
        // Catch up on anything that came while the channel was down.
        if (status === "SUBSCRIBED") void client.invalidateQueries({ queryKey: notificationKeys.list(userId) });
      });
    return () => {
      void supabase?.removeChannel(channel);
    };
  }, [client, userId]);
}

/** Marks some notifications (or, with no ids, all of them) read or unread. */
export function useMarkNotifications() {
  const client = useQueryClient();
  const userId = useUserId();
  return useMutation({
    meta: SILENT,
    mutationFn: async ({ ids, read }: { ids?: string[]; read: boolean }) => {
      const at = read ? new Date().toISOString() : null;
      patch(client, userId, (list) =>
        list.map((n) => (!ids || ids.includes(n.id) ? { ...n, read_at: read ? (n.read_at ?? at) : null } : n)),
      );
      let q = db().from("notifications").update({ read_at: at });
      q = ids ? q.in("id", ids) : q.eq("user_id", userId!);
      if (read) q = q.is("read_at", null);
      const { error } = await q;
      if (error) throw error;
    },
    onError: () => client.invalidateQueries({ queryKey: notificationKeys.list(userId) }),
  });
}
