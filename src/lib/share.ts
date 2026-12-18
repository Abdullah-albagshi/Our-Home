import { matchCatalog } from "./grocery-catalog";
import { parseSpokenItems, type SpokenItem } from "./shopping";

/**
 * Turning something shared from another app (a WhatsApp message, a link, a photo) into a
 * grocery item, a to-do or a document. Used by the /share screen and /api/shortcut/share.
 */

export type ShareKind = "grocery" | "todo" | "document";

export interface SharedInput {
  title?: string | null;
  text?: string | null;
  url?: string | null;
  hasFile?: boolean;
}

const URL_RE = /https?:\/\/[^\s<>"']+/gi;
const IS_URL_LINE = /^https?:\/\/\S+$/i;

// "[18/12/2026, 9:01 PM] Abdullah: " or "[9:01 م، 18‏/12‏/2026] أم محمد: " at the start of a copied WhatsApp line.
const WHATSAPP_HEADER = /^\s*\[[^\]\n]{4,40}\]\s*[^:\n]{1,40}:\s*/;
// Bullets, checkboxes and "1." / "2-" / "٣)" numbering at the start of a line.
const BULLET = /^\s*(?:[-*•·▪◦–—+]|[✅☑✔🔲⬜▫️]+|\(?[0-9٠-٩]{1,2}\s*[.)\-]|\[\s?[xX]?\s?\])\s*/u;

/** Text without WhatsApp "[date] Name:" prefixes and with tidy whitespace. */
export function cleanSharedText(text: string | null | undefined): string {
  return (text ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u200e\u200f\u202a-\u202e]/g, "")
    .split("\n")
    .map((line) => line.replace(WHATSAPP_HEADER, "").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function firstUrl(...parts: (string | null | undefined)[]): string | null {
  for (const p of parts) {
    const m = (p ?? "").match(URL_RE);
    if (m) return m[0];
  }
  return null;
}

/** Non-empty lines without bullets or numbering. */
export function sharedLines(text: string | null | undefined): string[] {
  return cleanSharedText(text)
    .split("\n")
    .map((l) => l.replace(BULLET, "").trim())
    .filter(Boolean);
}

/**
 * A shared list as grocery items: one item per line, and commas or "and" inside a line
 * split it further ("milk, eggs and 2 bread"). Links are left out.
 */
export function parseSharedGroceries(text: string | null | undefined): SpokenItem[] {
  const lines = sharedLines(text)
    .map((l) => l.replace(URL_RE, "").trim())
    .filter(Boolean);
  const items = lines.flatMap((l) => parseSpokenItems(l));
  const seen = new Set<string>();
  return items
    .filter((i) => i.name.length <= 120)
    .filter((i) => {
      const k = i.name.toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, 30);
}

const hostName = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

/**
 * A title and notes for a to-do or document. The title is the shared title, or the first
 * line of the text, or the link's site; the rest of the text and the link go in the notes.
 */
export function sharedDraft(input: SharedInput): { title: string; notes: string } {
  const text = cleanSharedText(input.text);
  const url = input.url?.trim() || null;
  const lines = text.split("\n").filter((l) => l.trim());
  let title = cleanSharedText(input.title).split("\n")[0] ?? "";
  let rest = lines;
  if (!title && lines.length) {
    const first = lines[0].replace(BULLET, "");
    // A line that is only a link makes a poor title.
    if (!IS_URL_LINE.test(first.trim())) {
      title = first;
      rest = lines.slice(1);
    }
  }
  if (!title) {
    const link = url ?? firstUrl(text);
    title = link ? hostName(link) : "";
  }
  if (title.length > 120) {
    rest = [title, ...rest];
    title = title.slice(0, 117).trimEnd() + "…";
  }
  const notes = [...rest];
  if (url && !text.includes(url)) notes.push(url);
  return { title: title.trim(), notes: notes.join("\n").trim() };
}

/** The most likely choice, so the share screen can open on it. */
export function guessShareKind(input: SharedInput): ShareKind {
  if (input.hasFile) return "document";
  const lines = sharedLines(input.text).filter((l) => !IS_URL_LINE.test(l));
  if (!lines.length) return input.url || firstUrl(input.text) ? "todo" : "grocery";
  const items = parseSharedGroceries(lines.join("\n"));
  const known = items.filter((i) => matchCatalog(i.name)).length;
  // Mostly things the catalog knows, or a list of short lines: a shopping list.
  if (items.length && known / items.length >= 0.5) return "grocery";
  if (lines.length >= 2 && lines.every((l) => l.split(/\s+/).length <= 3)) return "grocery";
  return "todo";
}
