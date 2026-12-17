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

export const RECEIPT_INSTRUCTIONS = `You read photos of shop receipts from Saudi Arabia for a household spending app.
Receipts may be in Arabic, English or both, and may be crumpled, faded or photographed at an angle.
Copy item names in the language printed (keep Arabic as Arabic). Prices are in SAR unless the receipt says otherwise.
Use the grand total paid including VAT. Do not invent items or numbers you cannot read; use null instead.
If the image is not a receipt or invoice, return an empty items list and null fields, with title "Not a receipt".`;

export type ScannedReceipt = z.infer<typeof ReceiptSchema>;
