import { describe, expect, it } from "vitest";
import { cleanSharedText, guessShareKind, parseSharedGroceries, sharedDraft } from "./share";

describe("cleanSharedText", () => {
  it("drops WhatsApp date and name prefixes", () => {
    expect(cleanSharedText("[18/12/2026, 9:01 PM] Abdullah: buy milk")).toBe("buy milk");
    expect(cleanSharedText("[9:01 م، 18‏/12‏/2026] أم محمد: حليب")).toBe("حليب");
  });
  it("keeps ordinary text with colons", () => {
    expect(cleanSharedText("Note: call the plumber")).toBe("Note: call the plumber");
  });
});

describe("parseSharedGroceries", () => {
  it("reads a bulleted WhatsApp list, one item per line", () => {
    const items = parseSharedGroceries("- حليب\n- خبز\n• بيض\n1. Tomatoes");
    expect(items.map((i) => i.name)).toEqual(["حليب", "خبز", "بيض", "Tomatoes"]);
  });
  it("splits commas inside a line and reads quantities", () => {
    const items = parseSharedGroceries("milk, eggs and 2 bread");
    expect(items).toEqual([
      { name: "milk", quantity: null },
      { name: "eggs", quantity: null },
      { name: "bread", quantity: 2 },
    ]);
  });
  it("drops links and repeats", () => {
    const items = parseSharedGroceries("milk\nhttps://example.com/x\nMilk");
    expect(items.map((i) => i.name)).toEqual(["milk"]);
  });
});

describe("sharedDraft", () => {
  it("uses the first line as the title and the rest as notes", () => {
    expect(sharedDraft({ text: "Fix the AC\nThe bedroom one drips" })).toEqual({
      title: "Fix the AC",
      notes: "The bedroom one drips",
    });
  });
  it("uses the shared title and adds the link to the notes", () => {
    expect(sharedDraft({ title: "Car insurance", url: "https://tawuniya.com/x" })).toEqual({
      title: "Car insurance",
      notes: "https://tawuniya.com/x",
    });
  });
  it("names a bare link after its site", () => {
    expect(sharedDraft({ text: "https://www.ikea.com/sa/en/p/123" })).toEqual({
      title: "ikea.com",
      notes: "https://www.ikea.com/sa/en/p/123",
    });
  });
});

describe("guessShareKind", () => {
  it("photos and files are documents", () => {
    expect(guessShareKind({ hasFile: true })).toBe("document");
  });
  it("a list of groceries is groceries", () => {
    expect(guessShareKind({ text: "حليب\nخبز\nبيض" })).toBe("grocery");
    expect(guessShareKind({ text: "milk, eggs and bread" })).toBe("grocery");
  });
  it("a sentence or a link is a to-do", () => {
    expect(guessShareKind({ text: "Call the plumber about the kitchen sink tomorrow" })).toBe("todo");
    expect(guessShareKind({ url: "https://example.com" })).toBe("todo");
  });
});
