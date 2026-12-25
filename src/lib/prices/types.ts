export type StoreId = "panda" | "danube" | "tamimi" | "alamer" | "ninja" | "lulu" | "carrefour" | "othaim" | "farm";
export type Lang = "ar" | "en";

/** How the app gets a store's prices. */
export type StoreMode =
  | "search" // live product search on the store's website
  | "link" // the store has product pages but no public search: paste a product link once
  | "flyer"; // no online catalog: show the store's weekly offers flyer

export interface StoreInfo {
  id: StoreId;
  name: { en: string; ar: string };
  mode: StoreMode;
  /** Where the user can see the weekly offers (flyer stores) or browse the shop. */
  url: string;
  /** Brand colour for the small store badge. */
  color: string;
}

export const STORES: StoreInfo[] = [
  { id: "panda", name: { en: "Panda", ar: "بنده" }, mode: "search", url: "https://panda.sa", color: "#00843d" },
  { id: "danube", name: { en: "Danube", ar: "الدانوب" }, mode: "search", url: "https://danube.sa", color: "#e30613" },
  { id: "tamimi", name: { en: "Tamimi", ar: "التميمي" }, mode: "search", url: "https://www.tamimimarkets.com", color: "#c8102e" },
  { id: "alamer", name: { en: "Al Amer", ar: "العامر" }, mode: "search", url: "https://shop.alamer-market.com", color: "#0b6e4f" },
  // Ninja's search page also covers beauty, home and baby, so it answers non-grocery searches too.
  { id: "ninja", name: { en: "Ninja", ar: "نينجا" }, mode: "search", url: "https://ananinja.com/sa/ar", color: "#5b2a86" },
  // LuLu's website refuses requests from servers (403), so it is offers-and-typed-price only.
  { id: "lulu", name: { en: "LuLu", ar: "لولو" }, mode: "flyer", url: "https://gcc.luluhypermarket.com/ar-sa/", color: "#e2001a" },
  // Carrefour answers hosting servers with a bot check after a few searches, so it is typed-price only.
  { id: "carrefour", name: { en: "Carrefour", ar: "كارفور" }, mode: "flyer", url: "https://www.carrefourksa.com/mafsau/ar/", color: "#1e5bc6" },
  { id: "othaim", name: { en: "Othaim", ar: "العثيم" }, mode: "flyer", url: "https://www.othaimmarkets.com/en/offers", color: "#f58220" },
  { id: "farm", name: { en: "Al Mazraa", ar: "المزرعة" }, mode: "flyer", url: "https://farm.com.sa/ar/Offers_Regions/1", color: "#2e7d32" },
];

/**
 * Shopping apps whose websites refuse requests from the app's server (Amazon, Noon).
 * Compare's free search offers them as one-tap links that open the same search there.
 */
export interface ShopLink {
  id: string;
  name: { en: string; ar: string };
  color: string;
  search: (q: string, lang: Lang) => string;
}

const enc = encodeURIComponent;
export const SHOP_LINKS: ShopLink[] = [
  { id: "amazon", name: { en: "Amazon", ar: "أمازون" }, color: "#ff9900", search: (q, l) => `https://www.amazon.sa/s?k=${enc(q)}&language=${l === "ar" ? "ar_AE" : "en_AE"}` },
  { id: "noon", name: { en: "noon", ar: "نون" }, color: "#feee00", search: (q, l) => `https://www.noon.com/saudi-${l}/search/?q=${enc(q)}` },
];

export const storeInfo = (id: StoreId) => STORES.find((s) => s.id === id)!;

export interface StoreProduct {
  store: StoreId;
  /** Store's own product id, stable across searches. */
  id: string;
  name: string;
  brand?: string;
  /** Pack size as the store writes it, e.g. "30 pcs" or "1.75 L". */
  size?: string;
  price: number;
  /** Price before discount, when the product is on sale. */
  regularPrice?: number;
  inStock: boolean;
  url: string;
  image?: string;
  barcode?: string;
}

export interface StoreResult {
  store: StoreId;
  ok: boolean;
  products: StoreProduct[];
  error?: string;
}
