import { describe, expect, it } from "vitest";
import { addDays, todayISO } from "./dates";
import { documentStatus, shouldRemindDocument } from "./documents";

describe("documentStatus", () => {
  it("has no status without an expiry date", () => {
    expect(documentStatus(null, 30).kind).toBe("none");
  });
  it("is soon inside the reminder window", () => {
    expect(documentStatus(addDays(todayISO(), 20), 30)).toEqual({ kind: "soon", days: 20 });
    expect(documentStatus(addDays(todayISO(), 40), 30).kind).toBe("valid");
    expect(documentStatus(addDays(todayISO(), 40), 60).kind).toBe("soon");
  });
  it("is expired after the date", () => {
    expect(documentStatus(addDays(todayISO(), -1), 30).kind).toBe("expired");
  });
});

describe("shouldRemindDocument", () => {
  it("reminds when the window opens, a week, a day and on the day", () => {
    const hits = Array.from({ length: 100 }, (_, d) => d).filter((d) => shouldRemindDocument(d, 60));
    expect(hits).toEqual([0, 1, 7, 60]);
  });
  it("skips 7 days when the window is shorter", () => {
    expect(shouldRemindDocument(7, 3)).toBe(false);
    expect(shouldRemindDocument(3, 3)).toBe(true);
  });
  it("never reminds after expiry", () => {
    expect(shouldRemindDocument(-1, 30)).toBe(false);
  });
});
