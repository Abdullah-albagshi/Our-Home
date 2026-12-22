import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RELEASES } from "../releases";
import type { PushPayload } from "./messages";
import { announceRelease } from "./release";

const notify = vi.hoisted(() => vi.fn());
vi.mock("./notify", () => ({ notify }));

/** Two homes, and a reminder_log that refuses a key it already has, like the real table. */
function fakeAdmin() {
  const log = new Set<string>();
  const admin = {
    from: (table: string) =>
      table === "households"
        ? { select: async () => ({ data: [{ id: "h1" }, { id: "h2" }], error: null }) }
        : {
            insert: async ({ key }: { key: string }) => {
              if (log.has(key)) return { error: { code: "23505" } };
              log.add(key);
              return { error: null };
            },
          },
  };
  return admin as unknown as SupabaseClient;
}

const latest = RELEASES[0];

beforeEach(() => {
  notify.mockReset().mockResolvedValue({ sent: 1, failed: 0 });
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("NEXT_PUBLIC_APP_VERSION", latest.version);
});
afterEach(() => vi.unstubAllEnvs());

describe("announceRelease", () => {
  it("tells every home once, in both languages", async () => {
    const admin = fakeAdmin();
    expect(await announceRelease(admin)).toEqual({ announced: true, version: latest.version, sent: 2 });
    expect(await announceRelease(admin)).toMatchObject({ announced: false, reason: "already announced" });
    expect(notify.mock.calls.map((c) => c[1])).toEqual(["h1", "h2"]);
    const build = notify.mock.calls[0][3] as (l: "ar" | "en") => PushPayload;
    expect(build("ar").body).toBe(latest.ar);
    expect(build("en").body).toBe(latest.en);
  });

  it("keeps going when one home fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    notify.mockRejectedValueOnce(new Error("down"));
    expect(await announceRelease(fakeAdmin())).toMatchObject({ announced: true, sent: 1 });
  });

  it("stays quiet on previews and versions without notes", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    expect((await announceRelease(fakeAdmin())).announced).toBe(false);
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_APP_VERSION", "0.0.1");
    expect((await announceRelease(fakeAdmin())).announced).toBe(false);
    expect(notify).not.toHaveBeenCalled();
  });
});
