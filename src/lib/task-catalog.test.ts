import { describe, expect, it } from "vitest";
import { COMMON_TASKS, matchTask, searchTasks, TASK_CATEGORIES } from "./task-catalog";

describe("common household tasks", () => {
  it("has unique ids and a valid category and repeat for every task", () => {
    expect(new Set(COMMON_TASKS.map((t) => t.id)).size).toBe(COMMON_TASKS.length);
    const categories = new Set(TASK_CATEGORIES.map((c) => c.id));
    for (const t of COMMON_TASKS) {
      expect(categories.has(t.category)).toBe(true);
      expect(t.every_days).toBeGreaterThanOrEqual(1);
      expect(t.every_days).toBeLessThanOrEqual(365);
      expect(t.ar.trim()).not.toBe("");
    }
  });

  it("matches a title in either language", () => {
    expect(matchTask("  water the PLANTS ")?.id).toBe("water-plants");
    expect(matchTask("سقي النباتات")?.id).toBe("water-plants");
    expect(matchTask("Something else")).toBeUndefined();
  });

  it("searches both languages", () => {
    expect(searchTasks("filter").map((t) => t.id)).toContain("ac-filter");
    expect(searchTasks("المكيف").map((t) => t.id)).toContain("ac-filter");
    expect(searchTasks(" ")).toEqual([]);
  });
});
