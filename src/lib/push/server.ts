import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import webpush from "web-push";
import type { PushLocale, PushPayload } from "./messages";

/**
 * Server side of Web Push. Needs these Vercel environment variables:
 *   NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto: or https: URL)
 *   SUPABASE_SERVICE_ROLE_KEY (reads every member's devices; never sent to the browser)
 */

export type PushKind = "groceries" | "todos" | "warranties" | "home" | "chat";

export interface Subscription {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth_key: string;
  locale: PushLocale;
}

export function pushConfigError(): string | null {
  const missing = [
    "NEXT_PUBLIC_SUPABASE_URL",
    "SUPABASE_SERVICE_ROLE_KEY",
    "NEXT_PUBLIC_VAPID_PUBLIC_KEY",
    "VAPID_PRIVATE_KEY",
  ].filter((k) => !process.env[k]);
  return missing.length ? `Missing environment variables: ${missing.join(", ")}` : null;
}

let configured = false;
function setupVapid() {
  if (configured) return;
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || "mailto:admin@example.com",
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
    process.env.VAPID_PRIVATE_KEY!,
  );
  configured = true;
}

export function adminClient(): SupabaseClient {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Devices in a household that opted in to this kind, optionally limited to some users. */
export async function findSubscriptions(
  admin: SupabaseClient,
  householdId: string,
  kind: PushKind | null,
  opts: { onlyUsers?: string[]; exceptUser?: string } = {},
): Promise<Subscription[]> {
  let q = admin
    .from("push_subscriptions")
    .select("id, user_id, endpoint, p256dh, auth_key, locale")
    .eq("household_id", householdId);
  if (kind) q = q.eq(`notify_${kind}`, true);
  if (opts.onlyUsers) q = q.in("user_id", opts.onlyUsers.length ? opts.onlyUsers : ["00000000-0000-0000-0000-000000000000"]);
  if (opts.exceptUser) q = q.neq("user_id", opts.exceptUser);
  const { data, error } = await q;
  if (error) throw error;
  return data as Subscription[];
}

/**
 * Sends one notification per device, written in the device's language (the builder
 * also gets the device, for per-person details such as the app icon badge).
 * Devices the push service says are gone (404/410) are removed.
 */
export async function sendPush(
  admin: SupabaseClient,
  subs: Subscription[],
  build: (locale: PushLocale, sub: Subscription) => PushPayload,
): Promise<{ sent: number; failed: number }> {
  setupVapid();
  let sent = 0;
  let failed = 0;
  const gone: string[] = [];
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth_key } },
          JSON.stringify(build(s.locale === "en" ? "en" : "ar", s)),
          { TTL: 60 * 60 * 24, urgency: "normal" },
        );
        sent++;
      } catch (e) {
        failed++;
        const status = (e as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) gone.push(s.id);
        else console.error("push failed", status, (e as Error).message);
      }
    }),
  );
  if (gone.length) await admin.from("push_subscriptions").delete().in("id", gone);
  if (sent) {
    await admin
      .from("push_subscriptions")
      .update({ last_sent_at: new Date().toISOString() })
      .in("id", subs.filter((s) => !gone.includes(s.id)).map((s) => s.id));
  }
  return { sent, failed };
}

/** Today's date in Riyadh as YYYY-MM-DD, plus n days. */
export function riyadhDate(addDays = 0): string {
  const now = new Date(Date.now() + addDays * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Riyadh" }).format(now);
}

/**
 * Convenience for scheduled jobs: notify every opted-in device in a household.
 * `payload` can be one text for everyone, or built per language.
 */
export async function sendPushToHousehold(
  householdId: string,
  payload: PushPayload | ((locale: PushLocale) => PushPayload),
  opts: { kind?: PushKind | null; onlyUsers?: string[]; exceptUser?: string } = {},
) {
  const admin = adminClient();
  const subs = await findSubscriptions(admin, householdId, opts.kind ?? null, opts);
  return sendPush(admin, subs, typeof payload === "function" ? payload : () => payload);
}
