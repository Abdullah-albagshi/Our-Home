import { createClient } from "@supabase/supabase-js";
import { messages } from "@/lib/push/messages";
import { pushConfigError, sendPushToHousehold } from "@/lib/push/server";
import { emojiFor, groupByAisle, parseSpokenItems } from "@/lib/shopping";

/**
 * Siri and the Home Screen widget. Same personal key as the Apple Pay automation.
 *
 *   POST /api/shortcut/grocery          add items
 *   Authorization: Bearer <personal key from Settings>
 *   { "text": "milk, eggs and 2 bread" }     // what was said to Siri
 *   { "items": ["Milk", "Eggs"] }            // or a ready list
 *   → { ok, added: [...], skipped: [...], message: "Added milk, eggs and bread" }
 *
 *   GET /api/shortcut/grocery           what's left to buy, in store-walk order
 *   → { ok, count, items: [{ name, quantity, note, emoji, aisle }], text: "🥛 Milk\n🥚 Eggs" }
 *   GET /api/shortcut/grocery?lang=ar   Arabic "message"/"text"
 */

type Lang = "ar" | "en";
const hasArabic = (s: string) => /[\u0600-\u06FF]/.test(s);

function client() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !anonKey) return null;
  return createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
}

function bearer(request: Request) {
  return request.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim() || null;
}

function fail(status: number, message: string) {
  return Response.json({ ok: false, error: message, message }, { status });
}

function keyError(code: string | undefined, fallback: string) {
  if (code === "28000") return fail(401, "This key is not valid or was revoked. Create a new one in Settings.");
  if (code === "22023") return fail(422, "Nothing to add.");
  return fail(500, fallback);
}

const join = (names: string[], lang: Lang) => {
  if (names.length <= 1) return names.join("");
  const and = lang === "ar" ? " و" : " and ";
  return names.slice(0, -1).join(lang === "ar" ? "، " : ", ") + and + names[names.length - 1];
};

export async function POST(request: Request) {
  const supabase = client();
  if (!supabase) return fail(500, "Supabase is not configured");
  const token = bearer(request);
  if (!token) return fail(401, "Missing key. Add the header Authorization: Bearer <your key>.");

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return fail(400, "The request body must be JSON.");
  }

  const text = typeof body.text === "string" ? body.text : "";
  const items = Array.isArray(body.items)
    ? body.items.filter((x): x is string => typeof x === "string" && x.trim() !== "").map((name) => ({ name: name.trim(), quantity: null }))
    : parseSpokenItems(text);
  const lang: Lang = body.lang === "en" || body.lang === "ar" ? body.lang : hasArabic(text || items.map((i) => i.name).join(" ")) ? "ar" : "en";
  if (!items.length) return fail(422, lang === "ar" ? "ما فهمت وش أضيف." : "I didn't catch what to add.");

  const { data, error } = await supabase.rpc("shortcut_add_groceries", {
    p_token: token,
    p_names: items.map((i) => i.name.slice(0, 120)),
    p_quantities: items.map((i) => i.quantity),
  });
  if (error) return keyError(error.code, error.message);

  const result = data as { household_id: string; user_id: string; display_name: string | null; added: string[]; skipped: string[] };
  const { added, skipped } = result;

  // Tell the other phone, like adding in the app does. Best effort.
  if (added.length && !pushConfigError()) {
    try {
      await sendPushToHousehold(result.household_id, (l) => messages.groceryAdded(l, result.display_name || "…", added), {
        kind: "groceries",
        exceptUser: result.user_id,
      });
    } catch (e) {
      console.error("siri push failed", (e as Error).message);
    }
  }

  const parts: string[] = [];
  if (added.length) parts.push(lang === "ar" ? `أضفت ${join(added, lang)}` : `Added ${join(added, lang)}`);
  if (skipped.length)
    parts.push(lang === "ar" ? `${join(skipped, lang)} موجود بالقائمة` : `${join(skipped, lang)} ${skipped.length > 1 ? "are" : "is"} already on the list`);
  return Response.json({ ok: true, added, skipped, message: parts.join(lang === "ar" ? "، و" : ". ") + "." }, { status: 201 });
}

export async function GET(request: Request) {
  const supabase = client();
  if (!supabase) return fail(500, "Supabase is not configured");
  const token = bearer(request) ?? new URL(request.url).searchParams.get("key");
  if (!token) return fail(401, "Missing key. Add the header Authorization: Bearer <your key>.");
  const lang: Lang = new URL(request.url).searchParams.get("lang") === "en" ? "en" : "ar";

  const { data, error } = await supabase.rpc("shortcut_list_groceries", { p_token: token });
  if (error) return keyError(error.code, error.message);

  const rows = (data ?? []) as { name: string; quantity: number | null; note: string | null; category: string | null }[];
  const groups = groupByAisle(rows);
  const items = groups.flatMap((g) =>
    g.items.map((i) => ({
      name: i.name,
      quantity: i.quantity == null ? null : Number(i.quantity),
      note: i.note,
      emoji: emojiFor(i.name),
      aisle: lang === "ar" ? g.ar : g.en,
    })),
  );
  const text = items.length
    ? items.map((i) => `${i.emoji} ${i.name}${i.quantity != null ? ` ×${i.quantity}` : ""}`).join("\n")
    : lang === "ar"
      ? "القائمة فاضية ✨"
      : "The list is empty ✨";
  const message =
    lang === "ar"
      ? items.length
        ? `عندك ${items.length} بالقائمة: ${join(items.slice(0, 8).map((i) => i.name), lang)}`
        : "القائمة فاضية"
      : items.length
        ? `You have ${items.length} on the list: ${join(items.slice(0, 8).map((i) => i.name), lang)}`
        : "The list is empty";

  return Response.json({ ok: true, count: items.length, items, text, message }, { headers: { "cache-control": "no-store" } });
}
