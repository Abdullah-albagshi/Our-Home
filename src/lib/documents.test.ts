import { describe, expect, it } from "vitest";
import { addDays, todayISO } from "./dates";
import { documentStatus } from "./documents";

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
