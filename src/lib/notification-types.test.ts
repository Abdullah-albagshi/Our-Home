import { describe, expect, it } from "vitest";
import { bellCount, groupByDay, safeUrl, type AppNotification } from "./notification-types";

const n = (id: string, created: Date, extra: Partial<AppNotification> = {}): AppNotification => ({
  id,
  household_id: "h",
  user_id: "u",
  kind: "todos",
  title_ar: "عنوان",
  body_ar: "",
  title_en: "Title",
  body_en: "",
  url: "/todos",
  created_at: created.toISOString(),
  read_at: null,
  ...extra,
});

describe("bellCount", () => {
  it("counts unread, leaving chat to the chat button", () => {
    const now = new Date();
    expect(
      bellCount([n("1", now), n("2", now, { read_at: now.toISOString() }), n("3", now, { kind: "chat" }), n("4", now, { kind: "home" })]),
    ).toBe(2);
  });
});

describe("groupByDay", () => {
  it("groups newest first into today, yesterday and older days", () => {
    const now = new Date(2026, 11, 19, 20, 0);
    const groups = groupByDay(
      [
        n("old", new Date(2026, 11, 10, 9, 0)),
        n("today1", new Date(2026, 11, 19, 8, 0)),
        n("yday", new Date(2026, 11, 18, 23, 30)),
        n("today2", new Date(2026, 11, 19, 19, 0)),
      ],
      now,
    );
    expect(groups.map((g) => g.day)).toEqual(["today", "yesterday", "2026-12-10"]);
    expect(groups[0].items.map((i) => i.id)).toEqual(["today2", "today1"]);
  });
});

describe("safeUrl", () => {
  it("only follows links inside the app", () => {
    expect(safeUrl("/groceries")).toBe("/groceries");
    expect(safeUrl("//evil.example")).toBe("/home");
    expect(safeUrl("https://evil.example")).toBe("/home");
  });
});
