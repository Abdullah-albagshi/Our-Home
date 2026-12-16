/** Shared helpers for reading store pages. */

export const BROWSER_HEADERS: Record<string, string> = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
  "Accept-Language": "ar-SA,ar;q=0.9,en;q=0.8",
};

export async function fetchText(url: string, init: RequestInit = {}, timeoutMs = 10_000): Promise<string> {
  const res = await fetch(url, {
    ...init,
    headers: { ...BROWSER_HEADERS, ...(init.headers as Record<string, string>) },
    signal: AbortSignal.timeout(timeoutMs),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

/** Arabic-Indic digits (٠-٩) to Latin, so "٣٠" reads as 30. */
export function latinDigits(s: string): string {
  return s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/٫/g, ".");
}

export function toNumber(v: unknown): number | undefined {
  if (v == null || v === "") return undefined;
  const n = Number(latinDigits(String(v)));
  return Number.isFinite(n) ? n : undefined;
}

/**
 * Returns the JSON array or object that starts at `start` in `s`, honouring strings,
 * so brackets inside product names don't end it early.
 */
export function sliceJson(s: string, start: number): string | null {
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < s.length; i++) {
    const c = s[i];
    if (inStr) {
      if (esc) esc = false;
      else if (c === "\\") esc = true;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === "[" || c === "{") depth++;
    else if (c === "]" || c === "}") {
      depth--;
      if (depth === 0) return s.slice(start, i + 1);
    }
  }
  return null;
}

/** Joins the React Server Component payload that Next.js sites embed in their HTML. */
export function nextFlightPayload(html: string): string {
  const parts: string[] = [];
  for (const m of html.matchAll(/self\.__next_f\.push\(\[1,"((?:[^"\\]|\\.)*)"\]\)/g)) {
    try {
      parts.push(JSON.parse(`"${m[1]}"`));
    } catch {
      /* skip a chunk we can't decode */
    }
  }
  return parts.join("");
}

/** Words of a search, lower-cased, digits normalised, short noise dropped. */
export function words(q: string): string[] {
  return latinDigits(q)
    .toLowerCase()
    .split(/[\s,،.+\-/()]+/)
    .filter((w) => w.length > 1);
}
