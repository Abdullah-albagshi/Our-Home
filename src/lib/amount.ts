/**
 * Reads an amount the way Apple Pay / Shortcuts may send it:
 * "SAR 1,234.50", "‏١٬٢٣٤٫٥٠ ر.س", "23,50 ﷼", 42 → 1234.5 / 1234.5 / 23.5 / 42.
 * Returns null when there is no number. Mirrors public.parse_amount in SQL.
 */
export function parseAmount(input: unknown): number | null {
  if (typeof input === "number") return Number.isFinite(input) && input >= 0 ? Math.round(input * 100) / 100 : null;
  if (typeof input !== "string") return null;
  let s = input
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/٫/g, ".")
    .replace(/٬/g, ",")
    .replace(/[^0-9.,]/g, "")
    // Drop separators left over from currency text ("ر.س") at either end.
    .replace(/^[.,]+|[.,]+$/g, "");
  if (!s) return null;
  if (s.includes(".")) s = s.replace(/,/g, "");
  else if (/,\d{1,2}$/.test(s)) s = s.replace(/,(\d{1,2})$/, ".$1").replace(/,/g, "");
  else s = s.replace(/,/g, "");
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  return Math.round(Number(s) * 100) / 100;
}
