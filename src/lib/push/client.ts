"use client";

import { db, supabase } from "@/lib/supabase";
import type { AppLocale } from "@/lib/i18n";

/** Public VAPID key (safe to ship). Push is offered only when it is set. */
export const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

export function pushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export function isIOS(): boolean {
  return typeof navigator !== "undefined" && /iPad|iPhone|iPod/.test(navigator.userAgent);
}

/** Opened from the Home Screen (needed for push on iPhone). */
export function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

async function registration(): Promise<ServiceWorkerRegistration> {
  const existing = await navigator.serviceWorker.getRegistration("/");
  if (existing) return existing;
  await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
  return navigator.serviceWorker.ready;
}

export async function currentSubscription(): Promise<PushSubscription | null> {
  if (!pushSupported()) return null;
  const reg = await navigator.serviceWorker.getRegistration("/");
  return (await reg?.pushManager.getSubscription()) ?? null;
}

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function save(sub: PushSubscription, locale: AppLocale) {
  const json = sub.toJSON();
  const { error } = await db().rpc("save_push_subscription", {
    p_endpoint: sub.endpoint,
    p_p256dh: json.keys?.p256dh,
    p_auth: json.keys?.auth,
    p_user_agent: navigator.userAgent,
    p_locale: locale,
  });
  if (error) throw error;
}

/** Asks for permission (must run from a tap) and saves this device. */
export async function enablePush(locale: AppLocale): Promise<PushSubscription> {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") throw new Error("permission-denied");
  const reg = await registration();
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) }));
  await save(sub, locale);
  return sub;
}

export async function disablePush(): Promise<void> {
  const sub = await currentSubscription();
  if (!sub) return;
  await db().from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
  await sub.unsubscribe();
}

/** Re-saves this device's subscription (keys can rotate, language can change). */
export async function syncPush(locale: AppLocale): Promise<void> {
  if (!VAPID_PUBLIC_KEY || !pushSupported() || Notification.permission !== "granted") return;
  const sub = await currentSubscription();
  if (sub) await save(sub, locale).catch(() => {});
}

export type PushEvent =
  | { event: "grocery_added"; names: string[] }
  | { event: "todo_assigned"; todoId: string }
  | { event: "todo_done"; todoId: string }
  | { event: "shopping_started" }
  | { event: "chat_message"; messageId: string }
  | { event: "chat_approval"; messageId: string }
  | { event: "chat_call"; messageId: string }
  | { event: "test" };

/** Asks the server to notify the household. Never throws, except for "test". */
export async function notifyHousehold(e: PushEvent): Promise<{ sent?: number; error?: string }> {
  try {
    const token = (await supabase?.auth.getSession())?.data.session?.access_token;
    if (!token) return { error: "Not signed in" };
    const res = await fetch("/api/push/notify", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify(e),
      keepalive: true,
    });
    const json = (await res.json().catch(() => ({}))) as { sent?: number; error?: string };
    return res.ok ? json : { error: json.error ?? `HTTP ${res.status}` };
  } catch (err) {
    return { error: (err as Error).message };
  }
}
