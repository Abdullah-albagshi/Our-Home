import type { SupabaseClient } from "@supabase/supabase-js";
import { findRelease } from "../releases";
import { messages } from "./messages";
import { notify } from "./notify";
import { claim } from "./server";

export type AnnounceResult = { announced: boolean; version?: string; sent?: number; reason?: string };

/**
 * Tells every household about the running version, once per version. Only the production
 * deploy announces: previews share the same database.
 */
export async function announceRelease(admin: SupabaseClient): Promise<AnnounceResult> {
  if (process.env.VERCEL_ENV !== "production") return { announced: false, reason: "not production" };
  const release = findRelease(process.env.NEXT_PUBLIC_APP_VERSION);
  if (!release) return { announced: false, reason: "no release notes" };
  const { version } = release;

  const { data, error } = await admin.from("households").select("id");
  if (error) throw error;
  if (!(await claim(admin, `release:${version}`))) return { announced: false, version, reason: "already announced" };

  let sent = 0;
  for (const { id } of data as { id: string }[]) {
    try {
      sent += (await notify(admin, id, { kind: "update" }, (l) => messages.newVersion(l, version, release[l]))).sent;
    } catch (e) {
      // One home failing must not keep the others from hearing about it.
      console.error("release notification failed", (e as Error).message);
    }
  }
  return { announced: true, version, sent };
}
