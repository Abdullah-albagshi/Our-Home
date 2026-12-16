/** Invite links: /join?code=ABC123 opens the app with the join code filled in. */
const PENDING_KEY = "pendingJoinCode";

export function inviteUrl(code: string): string {
  return `${window.location.origin}/join?code=${encodeURIComponent(code)}`;
}

/** Remembers the code from an invite link, so it survives signing up and confirming the email. */
export function capturePendingJoinCode() {
  if (typeof window === "undefined") return;
  const code = new URLSearchParams(window.location.search).get("code");
  if (window.location.pathname.startsWith("/join") && code && /^[A-Za-z0-9]{6}$/.test(code)) {
    localStorage.setItem(PENDING_KEY, code.toUpperCase());
  }
}

export function pendingJoinCode(): string {
  return (typeof localStorage !== "undefined" && localStorage.getItem(PENDING_KEY)) || "";
}

export function clearPendingJoinCode() {
  localStorage.removeItem(PENDING_KEY);
}

/** Opens the phone's share sheet, or copies the link where sharing isn't available. Returns "copied" or "shared". */
export async function shareInvite(code: string, homeName: string, text: string): Promise<"shared" | "copied" | "cancelled"> {
  const url = inviteUrl(code);
  if (navigator.share) {
    try {
      await navigator.share({ title: homeName, text, url });
      return "shared";
    } catch {
      return "cancelled";
    }
  }
  await navigator.clipboard?.writeText(`${text}\n${url}`);
  return "copied";
}
