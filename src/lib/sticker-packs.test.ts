import { describe, expect, it } from "vitest";
import { builtinSticker, builtinValue, EMOJI_STICKERS, isBuiltin, pushRecent, stickerEntries, WORD_STICKERS } from "./sticker-packs";

describe("built-in stickers", () => {
  it("have unique ids that round-trip through the stored value", () => {
    const ids = [...EMOJI_STICKERS, ...WORD_STICKERS].map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(builtinSticker(builtinValue(id))?.id).toBe(id);
  });

  it("treats storage paths as the household's own stickers", () => {
    expect(isBuiltin("h1/stickers/a.webp")).toBe(false);
    expect(builtinSticker("h1/stickers/a.webp")).toBeNull();
    expect(builtinSticker("b:nope")).toBeNull();
  });
});

describe("stickerEntries", () => {
  it("takes only the .webp stickers from a WhatsApp export", () => {
    const names = [
      "WhatsApp Chat - Me/_chat.txt",
      "WhatsApp Chat - Me/00000012-PHOTO-2026-12-20.jpg",
      "WhatsApp Chat - Me/00000013-STICKER-2026-12-20.webp",
      "STK-20261220-WA0001.webp",
      "__MACOSX/",
      "WhatsApp Chat - Me/._hidden.webp",
    ];
    expect(stickerEntries(names)).toEqual(["WhatsApp Chat - Me/00000013-STICKER-2026-12-20.webp", "STK-20261220-WA0001.webp"]);
  });

  it("falls back to PNGs when there are no .webp files", () => {
    expect(stickerEntries(["a.png", "b.jpg"])).toEqual(["a.png"]);
  });
});

describe("pushRecent", () => {
  it("moves a sticker to the front without repeats and keeps the list short", () => {
    expect(pushRecent(["a", "b", "c"], "b")).toEqual(["b", "a", "c"]);
    expect(pushRecent(["a", "b"], "c", 2)).toEqual(["c", "a"]);
  });
});
