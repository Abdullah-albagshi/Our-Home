import { describe, expect, it } from "vitest";
import { callSubject, countUnread, isRinging, RING_MS, type ChatMessage, type ChatRead } from "./chat-types";

const msg = (id: string, sender: string, created_at: string, extra: Partial<ChatMessage> = {}): ChatMessage => ({
  id,
  household_id: "h",
  sender,
  body: "hi",
  image_path: null,
  grocery_id: null,
  todo_id: null,
  ref_label: null,
  needs_approval: false,
  approval: null,
  approved_by: null,
  approved_at: null,
  created_at,
  ...extra,
});

describe("countUnread", () => {
  const messages = [
    msg("1", "her", "2026-12-17T10:00:00Z"),
    msg("2", "me", "2026-12-17T10:01:00Z"),
    msg("3", "her", "2026-12-17T10:02:00Z"),
    msg("4", "her", "2026-12-17T10:03:00Z"),
  ];

  it("counts everything from others when nothing was read yet", () => {
    expect(countUnread(messages, [], "me")).toBe(3);
  });

  it("counts only messages after the read position, never my own", () => {
    const reads: ChatRead[] = [{ household_id: "h", user_id: "me", last_read_at: "2026-12-17T10:02:00Z" }];
    expect(countUnread(messages, reads, "me")).toBe(1);
  });

  it("doesn't count messages deleted for everyone", () => {
    const withDeleted = [...messages, msg("5", "her", "2026-12-17T10:04:00Z", { body: null, deleted_at: "2026-12-17T10:05:00Z" })];
    expect(countUnread(withDeleted, [], "me")).toBe(3);
  });

  it("is zero when signed out", () => {
    expect(countUnread(messages, [], null)).toBe(0);
  });
});

describe("attention calls", () => {
  const at = "2026-12-22T20:00:00Z";
  const call = msg("call", "her", at, { body: null, call_status: "ringing" });

  it("rings only until the time is up or someone ends it", () => {
    const start = Date.parse(at);
    expect(isRinging("ringing", at, start + RING_MS - 1)).toBe(true);
    expect(isRinging("ringing", at, start + RING_MS)).toBe(false);
    expect(isRinging("answered", at, start)).toBe(false);
    expect(isRinging(null, at, start)).toBe(false);
  });

  it("shows the caller's latest recent message as what the call is about", () => {
    const list = [
      msg("old", "her", "2026-12-22T18:30:00Z"),
      msg("about", "her", "2026-12-22T19:58:00Z"),
      msg("mine", "me", "2026-12-22T19:59:00Z"),
      msg("gone", "her", "2026-12-22T19:59:10Z", { deleted_at: at }),
      msg("earlier call", "her", "2026-12-22T19:59:20Z", { call_status: "missed" }),
      call,
    ];
    expect(callSubject(list, call)?.id).toBe("about");
    expect(callSubject([list[0], call], call)).toBeUndefined();
  });
});
