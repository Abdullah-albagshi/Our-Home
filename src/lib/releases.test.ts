import { describe, expect, it } from "vitest";
import { version } from "../../package.json";
import { findRelease, RELEASES } from "./releases";

describe("releases", () => {
  it("describes the current version first, in both languages", () => {
    expect(RELEASES[0].version).toBe(version);
    for (const r of RELEASES) {
      expect(r.ar.trim()).not.toBe("");
      expect(r.en.trim()).not.toBe("");
    }
  });

  it("lists each version once", () => {
    expect(new Set(RELEASES.map((r) => r.version)).size).toBe(RELEASES.length);
  });

  it("has nothing to say about unknown versions", () => {
    expect(findRelease("0.0.1")).toBeUndefined();
    expect(findRelease(undefined)).toBeUndefined();
  });
});
