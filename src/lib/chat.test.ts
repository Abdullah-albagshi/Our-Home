import { describe, expect, it } from "vitest";
import { countUnread, type ChatMessage, type ChatRead } from "./chat-types";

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
