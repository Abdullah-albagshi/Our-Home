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

export type ScannedReceipt = z.infer<typeof ReceiptSchema>;
