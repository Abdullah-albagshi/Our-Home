import { createClient } from "@supabase/supabase-js";
import { parseAmount } from "@/lib/amount";

/**
 * Called by the iPhone Shortcuts automation after each Apple Pay payment.
 *
 *   POST /api/shortcut/purchase
 *   Authorization: Bearer <personal key from Settings>
 *   { "amount": "SAR 23.50", "merchant": "Panda", "card": "Mada",
 *     "location": "Riyadh", "latitude": 24.7, "longitude": 46.6 }   // location fields optional
 *
 * The key is checked inside the database (public.ingest_purchase), so this
 * route only needs the public anon key.
 */
export async function POST(request: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !anonKey) return fail(500, "Supabase is not configured");

  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();
  if (!token) return fail(401, "Missing key. Add the header Authorization: Bearer <your key>.");

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return fail(400, "The request body must be JSON.");
  }

  const amount = parseAmount(body.amount);
  if (amount == null) return fail(422, `Could not read the amount: ${String(body.amount ?? "")}`);

  const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 200) : null);
  const coord = (v: unknown, limit: number) => {
    const n = typeof v === "number" ? v : typeof v === "string" ? Number(v.replace(",", ".")) : NaN;
    return Number.isFinite(n) && Math.abs(n) <= limit ? n : null;
  };

  const supabase = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await supabase.rpc("ingest_purchase", {
    p_token: token,
    p_amount: String(amount),
    p_merchant: text(body.merchant),
    p_card: text(body.card),
    p_occurred_at: new Date().toISOString(),
    p_location: text(body.location),
    p_lat: coord(body.latitude, 90),
    p_lng: coord(body.longitude, 180),
  });

  if (error) {
    if (error.code === "28000") return fail(401, "This key is not valid or was revoked. Create a new one in Settings.");
    if (error.code === "22023") return fail(422, error.message);
    return fail(500, error.message);
  }
  return Response.json({ ok: true, id: data, amount }, { status: 201 });
}

function fail(status: number, message: string) {
  return Response.json({ ok: false, error: message }, { status });
}
