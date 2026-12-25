import { BROWSER_HEADERS } from "@/lib/prices/util";

// Temporary reachability check for candidate stores. Fixed URLs only.
const URLS = [
  "https://www.amazon.sa/s?k=eggs&i=grocery",
  "https://www.noon.com/saudi-en/search/?q=eggs",
  "https://www.noon.com/saudi-en/al-othaim-markets/",
  "https://www.noon.com/saudi-ar/noon-supermarket/",
  "https://ananinja.com/",
  "https://www.nana.sa/",
];

export async function GET() {
  const out = await Promise.all(
    URLS.map(async (u) => {
      try {
        const r = await fetch(u, { headers: BROWSER_HEADERS, cache: "no-store", signal: AbortSignal.timeout(10_000) });
        const t = await r.text();
        return {
          u,
          status: r.status,
          len: t.length,
          title: t.match(/<title[^>]*>([^<]{0,120})/)?.[1],
          price: /SAR|ر\.س|price|"offer_price"|a-price/i.test(t),
          captcha: /captcha|robot|Access Denied|cf-chl/i.test(t),
        };
      } catch (e) {
        return { u, error: String(e) };
      }
    }),
  );
  return Response.json(out);
}
