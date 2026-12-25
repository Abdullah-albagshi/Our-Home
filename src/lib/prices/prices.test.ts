import { describe, expect, it } from "vitest";
import { bestSplit, cheapestStore, storeTotals, type BasketLine } from "./compare";
import { danubeApiUrl, parseDanube } from "./danube";
import { matchScore, normalizeText, parseSize, rankProducts } from "./match";
import { parsePanda } from "./panda";
import { parseAlamer } from "./alamer";
import { parseNinja } from "./ninja";
import { parseCarrefour, sizeOf } from "./carrefour";
import { parseLulu } from "./lulu";
import { parseTamimiProduct, parseTamimiSearch } from "./tamimi";
import type { StoreProduct } from "./types";

describe("parsePanda", () => {
  const products = [
    {
      id: 45613,
      name: "Fakieh Large Eggs 30pcs",
      brand: { name: "Fakieh" },
      varieties: [
        { id: 33016, price: "12.99", undiscounted_price: "21.99", size: "30", unit: "Pieces", barcode: "440004293950", availability: 1 },
      ],
    },
    { id: 2, name: "Saha [Omega 3] Eggs", varieties: [{ id: 7, price: "36.99", undiscounted_price: "36.99", size: "30", unit: "Pieces" }] },
  ];
  const chunk = JSON.stringify(`2d:{"ids":"1, 2","products":${JSON.stringify(products)},"total":2}`);
  const html = `<html><script>self.__next_f.push([1,${chunk}])</script></html>`;

  it("reads products, sale price and barcode from the Next.js payload", () => {
    const out = parsePanda(html, "en");
    expect(out).toHaveLength(2);
    expect(out[0]).toMatchObject({ store: "panda", id: "33016", price: 12.99, regularPrice: 21.99, size: "30 Pieces", barcode: "440004293950" });
    expect(out[1].name).toBe("Saha [Omega 3] Eggs");
    expect(out[1].regularPrice).toBeUndefined();
  });

  it("returns nothing for a page without products", () => {
    expect(parsePanda("<html></html>", "ar")).toEqual([]);
  });
});

describe("Danube", () => {
  it("builds a word-by-word search", () => {
    expect(decodeURIComponent(danubeApiUrl("حليب طازج"))).toContain("q[name_cont_all][]=حليب&q[name_cont_all][]=طازج");
  });

  it("parses the product API", () => {
    const json = JSON.stringify({
      products: [
        { id: 6526, slug: "fakieh-eggs", name: "بيض", full_name: "فقيه بيض طازج ٣٠بيضة", full_name_en: "Fakieh Fresh Eggs 30pcs", brand_en: "Fakieh", price: "21.95", original_price: "24.95", in_stock: true, pack_size: "٣٠", pack_unit: "حبة" },
      ],
    });
    const [p] = parseDanube(json, "en");
    expect(p).toMatchObject({ id: "6526", name: "Fakieh Fresh Eggs 30pcs", price: 21.95, regularPrice: 24.95, size: "30 حبة", url: "https://danube.sa/en/products/fakieh-eggs" });
    expect(parseDanube(json, "ar")[0].name).toBe("فقيه بيض طازج ٣٠بيضة");
  });
});

describe("parseTamimiProduct", () => {
  it("reads the price attributes", () => {
    const html = `<title>Eggs Large - 30 pcs | Tamimi Markets</title><div data-cnstrc-item-id="211503" data-cnstrc-item-name="Eggs Large" data-cnstrc-item-price="16.99"></div><span>⃁22.50</span><span>⃁16.99</span>`;
    const p = parseTamimiProduct(html, "https://www.tamimimarkets.com/products/eggs-large-211503");
    expect(p).toMatchObject({ id: "211503", name: "Eggs Large", size: "30 pcs", price: 16.99, regularPrice: 22.5 });
  });
});

describe("matching", () => {
  it("folds Arabic spelling", () => {
    expect(normalizeText("البيضة أ")).toBe("البيضه ا");
  });

  it("ranks real eggs above white beans", () => {
    expect(matchScore("بيض", "فقيه بيض طازج ٣٠ بيضة")).toBeGreaterThan(matchScore("بيض", "فاصوليا بيضاء"));
    expect(matchScore("eggs", "Fakieh Large Eggs 30pcs")).toBe(1);
  });

  it("drops weak matches", () => {
    const mk = (name: string, price: number): StoreProduct => ({ store: "danube", id: name, name, price, inStock: true, url: "" });
    const ranked = rankProducts("fresh milk", [mk("Kinder Bueno Milk Chocolate", 3), mk("Almarai Fresh Milk 1L", 7), mk("Toothpaste", 5)]);
    expect(ranked.map((p) => p.name)).toEqual(["Almarai Fresh Milk 1L"]);
    expect(rankProducts("fresh milk", [mk("Toothpaste", 1)])).toEqual([]);
  });

  it("parses pack sizes", () => {
    expect(parseSize("1.75 L")).toEqual({ amount: 1750, unit: "ml" });
    expect(parseSize("٥٠٠ غرام")).toEqual({ amount: 500, unit: "g" });
    expect(parseSize("30 Pieces")).toEqual({ amount: 30, unit: "pcs" });
  });
});

describe("basket comparison", () => {
  const lines: BasketLine[] = [
    { key: "eggs", quantity: 1, prices: { panda: 12.99, danube: 21.95 } },
    { key: "milk", quantity: 2, prices: { panda: 7.5, danube: 7 } },
    { key: "rice", quantity: 1, prices: { panda: null, danube: 40 } },
  ];

  it("totals each store and lists missing items", () => {
    const [panda, danube] = storeTotals(lines, ["panda", "danube"]);
    expect(panda).toMatchObject({ total: 27.99, found: 2, missing: ["rice"] });
    expect(danube).toMatchObject({ total: 75.95, found: 3, missing: [] });
  });

  it("prefers the store that has everything", () => {
    expect(cheapestStore(storeTotals(lines, ["panda", "danube"]))?.store).toBe("danube");
  });

  it("splits the basket between two stores", () => {
    const plan = bestSplit(lines, ["panda", "danube"]);
    expect(plan).toMatchObject({ total: 66.99, assign: { eggs: "panda", milk: "danube", rice: "danube" }, missing: [] });
  });
});

import { CATALOG, matchCatalog, searchTermFor, suggestCatalog } from "../grocery-catalog";

describe("grocery catalog", () => {
  it("has unique ids and positive prices", () => {
    expect(new Set(CATALOG.map((c) => c.id)).size).toBe(CATALOG.length);
    expect(CATALOG.every((c) => c.price > 0)).toBe(true);
  });

  it("suggests in both languages", () => {
    expect(suggestCatalog("بيض")[0].id).toBe("eggs");
    expect(suggestCatalog("eg")[0].id).toBe("eggs");
    expect(suggestCatalog("حليب").map((c) => c.id)).toContain("milk");
  });

  it("matches list entries back to the catalog", () => {
    expect(matchCatalog("البيض")?.id).toBe("eggs");
    expect(matchCatalog("Eggs")?.id).toBe("eggs");
    expect(searchTermFor("طماطم", "ar")).toBe("طماطم");
    expect(searchTermFor("something odd", "en")).toBe("something odd");
  });
});

import { closestToSize } from "./match";

describe("closestToSize", () => {
  const mk = (name: string, size: string | undefined, price: number): StoreProduct => ({ store: "panda", id: name, name, size, price, inStock: true, url: "" });
  it("prefers the usual pack size", () => {
    const list = [mk("eggs 6", "6 قطع", 5.99), mk("eggs 10", "10 قطع", 6.75), mk("eggs 30", "30 قطعة", 12.99)];
    expect(closestToSize(list, "30 pcs")?.id).toBe("eggs 30");
    expect(closestToSize([mk("بيض ١٥بيضة", undefined, 12)], "30 pcs")?.id).toBe("بيض ١٥بيضة");
    expect(closestToSize(list)?.id).toBe("eggs 6");
  });
});

describe("search accuracy", () => {
  const mk = (name: string, size?: string): StoreProduct => ({ store: "panda", id: name, name, size, price: 5, inStock: true, url: "" });

  it("treats ماي as water, not mayonnaise", () => {
    expect(matchCatalog("ماي")?.id).toBe("water");
    expect(matchCatalog("موية")?.id).toBe("water");
    expect(searchTermFor("ماي", "ar")).toBe("مياه شرب");
    const water = CATALOG.find((c) => c.id === "water")!;
    const ranked = rankProducts("ماي", [mk("هاينز مايونيز 225 مل"), mk("نوفا مياه شرب 330 مل × 40")], { exclude: water.exclude });
    expect(ranked.map((p) => p.name)).toEqual([]);
    expect(rankProducts("مياه شرب", [mk("تريفا مايونيز 300مل"), mk("نوفا مياه شرب 40 حبة")], { exclude: water.exclude }).map((p) => p.name)).toEqual(["نوفا مياه شرب 40 حبة"]);
  });

  it("drops chocolate eggs from an eggs search", () => {
    const eggs = CATALOG.find((c) => c.id === "eggs")!;
    const ranked = rankProducts("بيض", [mk("أوزمو بيض وجوه 20 جم", "20 جرام"), mk("كيندر جوي بيض شوكولاتة"), mk("فقيه بيض ابيض كبير 30 حبة", "30 قطعة")], {
      exclude: eggs.exclude,
      size: eggs.size,
    });
    expect(ranked.map((p) => p.id)).toEqual(["فقيه بيض ابيض كبير 30 حبة"]);
  });

  it("has a big catalog across categories with Saudi brands", () => {
    expect(CATALOG.length).toBeGreaterThan(250);
    for (const id of ["halloumi", "macaroni", "pepsi", "coca_cola", "alrayan_water", "almarai_milk", "nadec_milk", "alyoum_chicken", "aldoha_rice", "lays", "mars", "goody_tuna", "nada_yogurt", "alsafi_milk"])
      expect(CATALOG.some((c) => c.id === id)).toBe(true);
    expect(new Set(CATALOG.map((c) => c.category)).size).toBeGreaterThanOrEqual(18);
  });
});

describe("milk search", () => {
  it("drops flavoured milk", () => {
    const milk = CATALOG.find((c) => c.id === "milk")!;
    const mk = (name: string): StoreProduct => ({ store: "panda", id: name, name, price: 2, inStock: true, url: "" });
    const ranked = rankProducts("حليب طازج", [mk("نادك حليب طازج شوكلاته 200مل"), mk("نادك حليب طازج بالمانجو 200مل"), mk("نادك حليب طازج بالشوكولا تة 360مل"), mk("المراعي حليب طازج كامل الدسم 2 لتر")], { exclude: milk.exclude });
    expect(ranked.map((p) => p.name)).toEqual(["المراعي حليب طازج كامل الدسم 2 لتر"]);
  });
});

describe("catalog pictures", () => {
  it("gives every common item its own emoji", async () => {
    const { itemEmoji } = await import("../catalog-emoji");
    const { CATALOG } = await import("../grocery-catalog");
    const used = new Set(CATALOG.map((c) => itemEmoji(c)));
    expect(used.has("🛒")).toBe(false);
    expect(used.size).toBeGreaterThan(80);
    expect(itemEmoji(CATALOG.find((c) => c.id === "water")!)).toBe("💧");
    expect(itemEmoji(CATALOG.find((c) => c.id === "eggs")!)).toBe("🥚");
  });
});

const flight = (payload: string) => `<script>self.__next_f.push([1,${JSON.stringify(payload)}])</script>`;

describe("more stores", () => {
  it("reads LuLu's search page and skips unpriced products", () => {
    const products = [
      { pk: 625366, name: "لولو بيض أبيض طازج كبير 30 قطعة", price: "17.850", retail_price: "27.250", in_stock: true, absolute_url: "/lulu-white-eggs-large-30-pcs/p/625366/", attributes: { brand: "LuLu", content: "30 pcs", main_ean: "6297000044682" }, productimage_set: [{ image: "https://x/1.jpg" }] },
      { pk: 1, name: "No price", price: "99999", retail_price: "99999" },
    ];
    const out = parseLulu(flight(`5:{"facets":[],"products":${JSON.stringify(products)},"x":1}`), "ar");
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ store: "lulu", price: 17.85, regularPrice: 27.25, size: "30 pcs", url: "https://gcc.luluhypermarket.com/ar-sa/lulu-white-eggs-large-30-pcs/p/625366/" });
  });

  it("reads Carrefour's product cards", () => {
    const card = (id: string, name: string, sell: number, marked: number) =>
      `{"url":"https://cdn.mafrservices.com/sys-master-root/a/${id}_main.jpg?im=Resize=(300,300)","productId":"${id}","productName":"${name}","shopName":"Carrefour","sellingPrice":${sell},"markedPrice":${marked},"currency":"SAR","productUrl":"/mafsau/ar/white-eggs/x/p/${id}"}`;
    const payload = `[${card("471728", "رحيمة بيض ابيض كبير 30 بيضة", 17.99, 19.75)},${card("9", "القريه بيض أبيض مميز، 30 حبة", 23, 23)},${card("471728", "dup", 1, 1)}]`;
    const out = parseCarrefour(flight(payload), "ar");
    expect(out.map((p) => p.id)).toEqual(["471728", "9"]);
    expect(out[0]).toMatchObject({ price: 17.99, regularPrice: 19.75, url: "https://www.carrefourksa.com/mafsau/ar/white-eggs/x/p/471728" });
    expect(out[0].image).toContain("471728_main.jpg");
    expect(out[1].regularPrice).toBeUndefined();
  });

  it("reads pack sizes from Carrefour names", () => {
    expect(sizeOf("المراعي حليب طازج كامل الدسم 500 مل")).toBe("500 مل");
    expect(sizeOf("صحة بيض سوبر × 6")).toBe("6 pcs");
    expect(sizeOf("صحة بيض كبير 6 حبات")).toBe("6 حبات");
  });
  it("reads Tamimi's search results at its branch price", () => {
    const json = JSON.stringify({ response: { results: [
      { value: "Eggs Large", data: { id: "211503", url: "https://www.tamimimarkets.com/products/eggs-large-211503", brand: "Al Watania", variant: "30 pcs", price: { V152: 22.5 }, net_price: { V152: 16.99 }, in_stock: { V152: true } } },
      { value: "Elsewhere only", data: { id: "2", price: { V999: 5 } } },
    ] } });
    const out = parseTamimiSearch(json);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ store: "tamimi", price: 16.99, regularPrice: 22.5, size: "30 pcs", brand: "Al Watania" });
  });
});

describe("Al Amer", () => {
  it("reads product cards from the search page", () => {
    const card = (id: number, name: string, price: string, img: string) => `<li class="product card">
      <a href="https://shop.alamer-market.com/products/${id}"><h3 class="p-name">${name}</h3>
      <img data-echo="x" src="https://shop.alamer-market.com/storage/images/products/${img}.png?2026-12-19 22:00:16"></a>
      <ins style="color: black "><span class="amount" > <span class="pricenum" > ${price}
      </span></ins></li>`;
    const html = card(1938, "الغدير بيض كبير 30&#039;ح", "16.5", "6287002270165") + card(5, "المراعي حليب طازج كامل الدسم 2لتر", "12.5", "6281007");
    const out = parseAlamer(html);
    expect(out).toHaveLength(2);
    expect(out[0]).toMatchObject({ store: "alamer", id: "1938", name: "الغدير بيض كبير 30'ح", price: 16.5, size: "30 حبة", barcode: "6287002270165", url: "https://shop.alamer-market.com/products/1938" });
    expect(out[1].size).toBe("2 لتر");
    expect(sizeOf("الظبي مياه شرب 40*330مل")).toBe("13200 مل");
  });
});

describe("parseNinja", () => {
  const products = [
    { id: "202686-19321249", name: "Areen Large Eggs Tray 30 PCS", nameAr: "ارين بيض كبير 30 حبة", productId: "19321249", type: "product", quantity: 100, isAvailable: true, priceCents: 1775, discountedPriceCents: 0, originalPriceCents: 2295, medias: [{ url: "https://img.ananinja.com/media/a" }] },
    { id: "202686-448012", name: "Arwa Water 40 * 330 ml", nameAr: "اروى مياه 40 * 330 مل", productId: "448012", type: "product", quantity: 0, isAvailable: true, priceCents: 2200, discountedPriceCents: 0, originalPriceCents: 2200, medias: [] },
  ];
  const chunk = JSON.stringify(`5:["$","div",null,{"lang":"ar","searchedProducts":${JSON.stringify(products)}}]`);
  const html = `<html><script>self.__next_f.push([1,${chunk}])</script></html>`;

  it("reads names, prices in halalas, sale price and stock", () => {
    const out = parseNinja(html, "ar");
    expect(out).toHaveLength(2);
    expect(out[0]).toMatchObject({ store: "ninja", id: "19321249", name: "ارين بيض كبير 30 حبة", price: 17.75, regularPrice: 22.95, inStock: true, url: "https://ananinja.com/sa/ar/product/areen-large-eggs-tray-30-pcs-19321249" });
    expect(out[1]).toMatchObject({ price: 22, regularPrice: undefined, inStock: false, size: "13200 مل" });
    expect(parseNinja(html, "en")[0].name).toBe("Areen Large Eggs Tray 30 PCS");
  });

  it("throws on a page that isn't a search page, so the store shows as unavailable", () => {
    expect(() => parseNinja("<html>blocked</html>", "ar")).toThrow();
  });
});
