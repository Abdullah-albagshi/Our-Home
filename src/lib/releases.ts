/**
 * What's new in each app version, newest first. When a version that is listed here goes
 * live, everyone gets one notification with its text (see src/lib/push/release.ts).
 * The version is the one in package.json; releases.test.ts checks that they match.
 */
export interface Release {
  version: string;
  ar: string;
  en: string;
}

export const RELEASES: Release[] = [
  {
    version: "1.1.0",
    ar: "صار التطبيق يرسل لك إشعاراً مع كل إصدار جديد، وفيه أهم التغييرات.",
    en: "The app now sends you a notification for each new version, with what changed.",
  },
];

export function findRelease(version: string | undefined): Release | undefined {
  return RELEASES.find((r) => r.version === version);
}
