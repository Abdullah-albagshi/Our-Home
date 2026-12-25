/**
 * The build this deploy was made from. Open copies of the app poll it and offer to
 * reload when it no longer matches the build they are running. The announce-release workflow
 * reads `version` to know when a release is live.
 *
 *   GET /api/version → { "build": "dpl_…", "version": "1.1.0" }
 */
export function GET() {
  return Response.json(
    { build: process.env.NEXT_PUBLIC_BUILD_ID ?? "", version: process.env.NEXT_PUBLIC_APP_VERSION ?? "" },
    { headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}
