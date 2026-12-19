import { createClient } from "@supabase/supabase-js";
import { messages } from "@/lib/push/messages";
import { notifyHousehold } from "@/lib/push/notify";
import { pushConfigError } from "@/lib/push/server";
import type { SpokenItem } from "@/lib/shopping";

/**
 * Shared by the iPhone Shortcut / Scriptable routes under /api/shortcut. They are called with
 * the personal key from Settings, which the database checks (token_owner), so they only need
 * the anon key.
 */

export type Lang = "ar" | "en";
export const hasArabic = (s: string) => /[\u0600-\u06FF]/.test(s);

export function anonClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !anonKey) return null;
  return createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
}
export type AnonClient = NonNullable<ReturnType<typeof anonClient>>;

export function bearer(request: Request) {
  return request.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim() || null;
}

export function fail(status: number, message: string) {
  return Response.json({ ok: false, error: message, message }, { status });
}

export function keyError(code: string | undefined, fallback: string) {
  if (code === "28000") return fail(401, "This key is not valid or was revoked. Create a new one in Settings.");
  if (code === "22023") return fail(422, "Nothing to add.");
  return fail(500, fallback);
}

export const joinNames = (names: string[], lang: Lang) => {
  if (names.length <= 1) return names.join("");
  const and = lang === "ar" ? " و" : " and ";
  return names.slice(0, -1).join(lang === "ar" ? "، " : ", ") + and + names[names.length - 1];
};

/** Adds items to the list with the key, tells the other phone, and says what happened. */
export async function addGroceriesWithKey(supabase: AnonClient, token: string, items: SpokenItem[], lang: Lang) {
  const { data, error } = await supabase.rpc("shortcut_add_groceries", {
    p_token: token,
    p_names: items.map((i) => i.name.slice(0, 120)),
    p_quantities: items.map((i) => i.quantity),
  });
  if (error) return { error: keyError(error.code, error.message) };

  const result = data as { household_id: string; user_id: string; display_name: string | null; added: string[]; skipped: string[] };
  const { added, skipped } = result;

  // Tell the other phone, like adding in the app does. Best effort.
  if (added.length && !pushConfigError()) {
    try {
      await notifyHousehold(result.household_id, { kind: "groceries", exceptUser: result.user_id }, (l) =>
        messages.groceryAdded(l, result.display_name || "…", added),
      );
    } catch (e) {
      console.error("shortcut push failed", (e as Error).message);
    }
  }

  const parts: string[] = [];
  if (added.length) parts.push(lang === "ar" ? `أضفت ${joinNames(added, lang)}` : `Added ${joinNames(added, lang)}`);
  if (skipped.length)
    parts.push(
      lang === "ar"
        ? `${joinNames(skipped, lang)} موجود بالقائمة`
        : `${joinNames(skipped, lang)} ${skipped.length > 1 ? "are" : "is"} already on the list`,
    );
  return { added, skipped, message: parts.join(lang === "ar" ? "، و" : ". ") + "." };
}
