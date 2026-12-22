import { announceRelease } from "@/lib/push/release";
import { adminClient, pushConfigError } from "@/lib/push/server";

/**
 * Notifies everyone about the version this deploy runs. Called by
 * .github/workflows/announce-release.yml once a new version is live.
 *
 * Needs no secret: the text comes from src/lib/releases.ts and each version is only ever
 * announced once, so calling it again does nothing.
 *
 *   POST /api/version/announce → { "ok": true, "announced": true, "version": "1.1.0", "sent": 2 }
 */
export async function POST() {
  const configError = pushConfigError();
  if (configError) return Response.json({ ok: false, error: "Push is not set up" }, { status: 503 });
  try {
    return Response.json({ ok: true, ...(await announceRelease(adminClient())) });
  } catch (e) {
    console.error("announce release failed", (e as Error).message);
    return Response.json({ ok: false, error: "Could not announce the release" }, { status: 500 });
  }
}
