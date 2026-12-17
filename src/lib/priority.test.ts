import { describe, expect, it } from "vitest";
import { sortByPriority, type Priority } from "./priority";

const item = (id: string, priority: Priority, created_at = "2026-12-01T00:00:00Z") => ({ id, priority, created_at });

describe("sortByPriority", () => {
  it("puts urgent first and whenever last, newest first within a level", () => {
    const list = [
      item("low", 0),
      item("normal-old", 1),
      item("urgent", 2),
      item("normal-new", 1, "2026-12-10T00:00:00Z"),
    ];
    expect(sortByPriority(list).map((i) => i.id)).toEqual(["urgent", "normal-new", "normal-old", "low"]);
  });
});
