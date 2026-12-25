import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { guideFor, GUIDES } from "./guide";
import ar from "./i18n/ar.json";
import en from "./i18n/en.json";

const source = readdirSync("src", { recursive: true, encoding: "utf8" })
  .filter((f) => f.endsWith(".tsx"))
  .map((f) => readFileSync(join("src", f), "utf8"))
  .join("\n");
const steps = Object.values(GUIDES).flat();

describe("guideFor", () => {
  it("shows each screen's guide once to new people", () => {
    expect(guideFor("/home", [])).toBe("/home");
    expect(guideFor("/groceries", ["/home"])).toBe("/groceries");
    expect(guideFor("/home", ["/home"])).toBeNull();
  });

  it("shows nothing to people who were here before, or turned it off", () => {
    expect(guideFor("/home", undefined)).toBeNull();
    expect(guideFor("/home", null)).toBeNull();
  });

  it("shows nothing on screens without a guide", () => {
    expect(guideFor("/search", [])).toBeNull();
    expect(guideFor("toString", [])).toBeNull();
  });
});

describe("screen guides", () => {
  it("stay short and belong to real screens", () => {
    for (const [path, tips] of Object.entries(GUIDES)) {
      expect(existsSync(`src/app${path}/page.tsx`), path).toBe(true);
      expect(tips.length, path).toBeLessThanOrEqual(3);
    }
  });

  it("have a title and text for every tip in both languages", () => {
    const keys = steps.map((s) => s.key).sort();
    for (const { guide } of [ar, en]) {
      expect(Object.keys(guide.steps).sort()).toEqual(keys);
      for (const step of Object.values(guide.steps)) {
        expect(step.title.trim()).not.toBe("");
        expect(step.body.trim()).not.toBe("");
      }
    }
  });

  it("point only at parts that exist on the screens", () => {
    // A section in More is marked with a name from its list.
    expect(source).toContain("data-guide={guide}");
    for (const target of steps.flatMap((s) => [...s.targets])) {
      expect(source, target).toMatch(new RegExp(`(data-)?guide[=:] ?"${target}"`));
    }
  });
});
