import { emojiFor, groupByAisle, parseSpokenItems } from "@/lib/shopping";
import { addGroceriesWithKey, anonClient, bearer, fail, hasArabic, joinNames as join, keyError, type Lang } from "@/lib/shortcut-server";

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

export async function POST(request: Request) {
  const supabase = anonClient();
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

  const result = await addGroceriesWithKey(supabase, token, items, lang);
  if ("error" in result) return result.error;
  return Response.json({ ok: true, ...result }, { status: 201 });
}

export async function GET(request: Request) {
  const supabase = anonClient();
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
