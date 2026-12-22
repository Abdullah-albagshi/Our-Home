import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { RING_MS } from "../chat-types";
import type { PushPayload } from "./messages";

const pushes: PushPayload[] = [];
const recorded = vi.fn();
let subscriptions = [{ id: "s1", user_id: "her" }];

vi.mock("./badge", () => ({ appBadge: async () => 3 }));
vi.mock("./notify", () => ({ householdMembers: async () => ["her"], recordNotifications: (...a: unknown[]) => recorded(...a) }));
vi.mock("./server", () => ({
  findSubscriptions: async () => subscriptions,
  sendPush: async (_a: unknown, subs: unknown[], build: (l: string, s: unknown) => PushPayload) => {
    pushes.push(build("en", subs[0]));
    return { sent: 1, failed: 0 };
  },
}));

import { ringHousehold } from "./call";

/** Just enough of the client: the caller's last message, then the call's status. */
function fakeAdmin(status: () => string) {
  const table = {
    select: (cols: string) => {
      const result = { data: cols === "call_status" ? { call_status: status() } : { body: "Where are you?" } };
      const q: Record<string, unknown> = {};
      for (const m of ["eq", "is", "lt", "gt", "order", "limit"]) q[m] = () => q;
      q.maybeSingle = async () => result;
      return q;
    },
  };
  return { from: () => table } as unknown as SupabaseClient;
}

const call = { id: "c1", caller: "me", who: "Sara", at: "2026-12-22T20:00:00Z" };
const titles = () => pushes.map((p) => p.title);

async function run(status: () => string) {
  const r = await ringHousehold(fakeAdmin(status), "h", call);
  const rest = r.keepRinging?.();
  await vi.advanceTimersByTimeAsync(RING_MS + 5_000);
  await rest;
  return r;
}

describe("ringHousehold", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    pushes.length = 0;
    recorded.mockClear();
    subscriptions = [{ id: "s1", user_id: "her" }];
  });
  afterEach(() => vi.useRealTimers());

  it("rings every 5 seconds, then says the call was missed", async () => {
    await run(() => "ringing");
    expect(titles()).toEqual([...Array(8).fill("📞 Sara is calling you"), "📵 Missed call from Sara"]);
    expect(pushes[0]).toMatchObject({ body: "Where are you?", url: "/chat?call=c1", badge: 3 });
    expect(recorded).toHaveBeenCalledTimes(1);
  });

  it("stops quietly once answered", async () => {
    const start = Date.now();
    await run(() => (Date.now() - start >= 9_000 ? "answered" : "ringing"));
    expect(titles()).toEqual(Array(2).fill("📞 Sara is calling you"));
  });

  it("turns into a missed call when the caller hangs up", async () => {
    const start = Date.now();
    await run(() => (Date.now() - start >= 4_000 ? "missed" : "ringing"));
    expect(titles()).toEqual(["📞 Sara is calling you", "📵 Missed call from Sara"]);
  });

  it("sends nothing when no phone has chat notifications on", async () => {
    subscriptions = [];
    const r = await run(() => "ringing");
    expect(r).toMatchObject({ sent: 0, keepRinging: null });
    expect(pushes).toEqual([]);
  });
});
