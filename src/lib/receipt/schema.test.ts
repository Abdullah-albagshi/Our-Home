import { describe, expect, it } from "vitest";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { checkReceiptDate, ReceiptSchema, receiptInstructions, riyadhToday } from "./schema";

describe("ReceiptSchema", () => {
  it("accepts a typical Saudi receipt", () => {
    const r = ReceiptSchema.parse({
      store: "بنده",
      title: "Weekly groceries",
      date: "2026-12-15",
      total: 87.5,
      currency: "SAR",
      category: "Groceries",
      items: [{ name: "حليب المراعي ٢ لتر", quantity: 2, unit_price: 11.5, total: 23 }],
    });
    expect(r.items[0].total).toBe(23);
  });

  it("rejects an unknown category", () => {
    expect(() => ReceiptSchema.parse({ store: null, title: "x", date: null, total: null, currency: null, category: "Toys", items: [] })).toThrow();
  });

  it("converts to a JSON schema output format", () => {
    const format = betaZodOutputFormat(ReceiptSchema);
    expect(format.type).toBe("json_schema");
  });
});

describe("geminiSchema", () => {
  it("is a plain object schema without a $schema key", async () => {
    const { geminiSchema } = await import("./gemini");
    const s = geminiSchema();
    expect(s.$schema).toBeUndefined();
    expect(s.type).toBe("object");
    expect(Object.keys(s.properties as object)).toContain("items");
  });
});

describe("readWithGemini fallback", () => {
  it("moves to the next model when the first one is busy", async () => {
    const { readWithGemini } = await import("./gemini");
    process.env.GEMINI_API_KEY = "test";
    const answer = { store: "Panda", title: "Groceries", date: null, total: 10, currency: "SAR", category: "Groceries", items: [] };
    const calls: string[] = [];
    const original = globalThis.fetch;
    globalThis.fetch = (async (url: string) => {
      calls.push(url);
      if (calls.length === 1) return new Response(JSON.stringify({ error: { message: "high demand" } }), { status: 503 });
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(answer) }] } }] }));
    }) as typeof fetch;
    try {
      const r = await readWithGemini("", "image/jpeg");
      expect(r.store).toBe("Panda");
      expect(calls[1]).toContain("lite");
    } finally {
      globalThis.fetch = original;
    }
  });

  it("says the scanner is busy when every model fails", async () => {
    const { readWithGemini } = await import("./gemini");
    const original = globalThis.fetch;
    globalThis.fetch = (async () => new Response("{}", { status: 503 })) as typeof fetch;
    try {
      await expect(readWithGemini("", "image/jpeg")).rejects.toThrow(/busy/);
    } finally {
      globalThis.fetch = original;
    }
  });
});

describe("receipt dates", () => {
  it("tells the model today's date", () => {
    expect(receiptInstructions("2026-12-20")).toContain("Today is 2026-12-20");
  });

  it("gives the Riyadh date, not the UTC one", () => {
    // 22:30 UTC on Nov 30 is already Dec 1 in Riyadh (UTC+3).
    expect(riyadhToday(new Date("2026-11-30T22:30:00Z"))).toBe("2026-12-01");
  });

  it("uses recent dates and flags ones over a year old", () => {
    expect(checkReceiptDate("2026-11-30", "2026-12-20")).toEqual({ date: "2026-11-30", old: false });
    expect(checkReceiptDate("2023-11-30", "2026-12-20")).toEqual({ date: "2023-11-30", old: true });
  });

  it("drops future, malformed and missing dates", () => {
    expect(checkReceiptDate("2026-12-21", "2026-12-20").date).toBeNull();
    expect(checkReceiptDate("30/11/2026", "2026-12-20").date).toBeNull();
    expect(checkReceiptDate(null, "2026-12-20").date).toBeNull();
  });
});
