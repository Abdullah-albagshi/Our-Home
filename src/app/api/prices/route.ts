import type { NextRequest } from "next/server";
import { isTamimiUrl } from "@/lib/prices/tamimi";
import { debugSearch, searchStores, tamimiProduct } from "@/lib/prices/server";
import type { Lang, StoreId } from "@/lib/prices/types";

/**
 * GET /api/prices?q=بيض&lang=ar[&stores=panda,danube]  → live search results per store
 * GET /api/prices?url=https://www.tamimimarkets.com/products/...  → one Tamimi product
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;

  const url = params.get("url");
  if (url) {
    if (!isTamimiUrl(url)) return Response.json({ error: "unsupported link" }, { status: 400 });
    try {
      const product = await tamimiProduct(url);
      if (!product) return Response.json({ error: "price not found on page" }, { status: 404 });
      return Response.json({ product });
    } catch (e) {
      return Response.json({ error: e instanceof Error ? e.message : "fetch failed" }, { status: 502 });
    }
  }

  const dbg = params.get("debug");
  if (dbg) return Response.json(await debugSearch(dbg as StoreId, params.get("q") ?? "eggs", "ar"));

  const q = params.get("q")?.trim();
  if (!q) return Response.json({ error: "missing q" }, { status: 400 });
  const lang: Lang = params.get("lang") === "en" ? "en" : "ar";
  const stores = params.get("stores")?.split(",") as StoreId[] | undefined;
  const results = await searchStores(q, lang, stores);
  return Response.json(
    { q, lang, results, fetchedAt: new Date().toISOString() },
    { headers: { "Cache-Control": "private, max-age=600" } },
  );
}
