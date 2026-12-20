import { z } from "zod/v4";
import { CATEGORIES } from "../categories";

/** What a scanned receipt comes back as. Shared by the API route and the purchase form. */
export const ReceiptSchema = z.object({
  store: z.string().nullable().describe("Shop name as printed, e.g. Panda, الدانوب, Jarir. Null if not visible."),
  title: z.string().describe("Short description of the purchase for a list, e.g. Weekly groceries, AC repair, Pharmacy"),
  date: z.string().nullable().describe("Purchase date as YYYY-MM-DD (Gregorian). Convert Hijri dates. Null if not visible."),
  total: z.number().nullable().describe("Grand total actually paid, VAT included. Null if not visible."),
  currency: z.string().nullable().describe("ISO currency code, SAR for Saudi riyal (ر.س, ريال, SR)."),
  category: z.enum(CATEGORIES).nullable().describe("Best spending category for the whole receipt."),
  items: z
    .array(
      z.object({
        name: z.string().describe("Item name as printed, in its original language (Arabic or English), cleaned of codes."),
        quantity: z.number().nullable(),
        unit_price: z.number().nullable(),
        total: z.number().nullable().describe("Line total for this item."),
      }),
    )
    .describe("Purchased line items. Leave out VAT, subtotal, discounts summary, payment and change lines."),
});

/**
 * The model has no idea what today is, so without it a faded or two-digit year gets guessed
 * (a November 2026 receipt came back as 2023-11-30 and dropped out of the monthly stats).
 */
export function receiptInstructions(today: string): string {
  return `You read photos of shop receipts from Saudi Arabia for a household spending app.
Receipts may be in Arabic, English or both, and may be crumpled, faded or photographed at an angle.
Copy item names in the language printed (keep Arabic as Arabic). Prices are in SAR unless the receipt says otherwise.
Use the grand total paid including VAT. Do not invent items or numbers you cannot read; use null instead.
Today is ${today}. Receipts are almost always from the last few weeks and never from the future.
Saudi receipts print dates day first (DD/MM/YYYY, DD-MM-YY or DD.MM.YYYY); a two-digit year YY means 20YY.
Read the year digit by digit. If it is unclear, pick the most recent year that keeps the date on or before today.
If the image is not a receipt or invoice, return an empty items list and null fields, with title "Not a receipt".`;
}

/** Today's date in Saudi Arabia as YYYY-MM-DD (the server runs in UTC). */
export function riyadhToday(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Riyadh", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/**
 * What the purchase form does with a scanned date: a valid date that isn't in the future is used,
 * and one more than about a year old is flagged so the user double-checks the year.
 */
export function checkReceiptDate(date: string | null, today: string): { date: string | null; old: boolean } {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date)) || date > today) {
    return { date: null, old: false };
  }
  const days = (Date.parse(today) - Date.parse(date)) / 86_400_000;
  return { date, old: days > 370 };
}

export type ScannedReceipt = z.infer<typeof ReceiptSchema>;
