import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GUIDE_STEPS } from "./guide";
import ar from "./i18n/ar.json";
import en from "./i18n/en.json";

const source = readdirSync("src", { recursive: true, encoding: "utf8" })
  .filter((f) => f.endsWith(".tsx"))
  .map((f) => readFileSync(join("src", f), "utf8"))
  .join("\n");

describe("app guide", () => {
  it("has a title and text for every step in both languages", () => {
    const keys = GUIDE_STEPS.map((s) => s.key).sort();
    for (const { guide } of [ar, en]) {
      expect(Object.keys(guide.steps).sort()).toEqual(keys);
      for (const step of Object.values(guide.steps)) {
        expect(step.title.trim()).not.toBe("");
        expect(step.body.trim()).not.toBe("");
      }
    }
  });

  it("points only at parts that exist on the screens", () => {
    // The sections in More are marked with a name built from their key.
    expect(source).toContain('data-guide={guide}');
    for (const target of GUIDE_STEPS.flatMap((s) => [...s.targets])) {
      expect(source, target).toMatch(new RegExp(`(data-)?guide[=:] ?"${target}"`));
    }
  });
});
