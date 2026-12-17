import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { adminClient } from "@/lib/push/server";
import { ReceiptSchema } from "@/lib/receipt/schema";

/**
 * Reads a photo of a receipt and returns the store, date, total and line items.
 *
 *   POST /api/scan/receipt
 *   Authorization: Bearer <Supabase access token>
 *   multipart/form-data with "file" (JPEG/PNG/WebP image or PDF)
 *
 * Needs ANTHROPIC_API_KEY (and SUPABASE_SERVICE_ROLE_KEY, to check the caller is signed in).
 */
export const maxDuration = 60;

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
type ImageType = (typeof IMAGE_TYPES)[number];
const MAX_BYTES = 4 * 1024 * 1024;

const SYSTEM = `You read photos of shop receipts from Saudi Arabia for a household spending app.
Receipts may be in Arabic, English or both, and may be crumpled, faded or photographed at an angle.
Copy item names in the language printed (keep Arabic as Arabic). Prices are in SAR unless the receipt says otherwise.
Use the grand total paid including VAT. Do not invent items or numbers you cannot read; use null instead.
If the image is not a receipt or invoice, return an empty items list and null fields, with title "Not a receipt".`;

export async function POST(request: Request) {
  if (!process.env.ANTHROPIC_API_KEY) return fail(503, "Receipt scanning is not set up yet (ANTHROPIC_API_KEY is missing).");
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return fail(503, "SUPABASE_SERVICE_ROLE_KEY is missing.");

  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();
  if (!token) return fail(401, "Not signed in");
  const { data: userData, error: userError } = await adminClient().auth.getUser(token);
  if (userError || !userData.user) return fail(401, "Not signed in");

  let file: File | null = null;
  try {
    const form = await request.formData();
    const f = form.get("file");
    file = f instanceof File ? f : null;
  } catch {
    return fail(400, "Send the photo as multipart/form-data in a field called file.");
  }
  if (!file) return fail(400, "No photo received.");
  if (file.size > MAX_BYTES) return fail(413, "The photo is too large (4 MB at most).");

  const data = Buffer.from(await file.arrayBuffer()).toString("base64");
  let media: Anthropic.Beta.BetaContentBlockParam;
  if (file.type === "application/pdf") {
    media = { type: "document", source: { type: "base64", media_type: "application/pdf", data } };
  } else if (IMAGE_TYPES.includes(file.type as ImageType)) {
    media = { type: "image", source: { type: "base64", media_type: file.type as ImageType, data } };
  } else {
    return fail(415, "Use a JPEG, PNG or WebP photo, or a PDF.");
  }

  const client = new Anthropic();
  try {
    const response = await client.beta.messages.parse({
      model: "claude-opus-5-5",
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "medium", format: betaZodOutputFormat(ReceiptSchema) },
      system: SYSTEM,
      messages: [{ role: "user", content: [media, { type: "text", text: "Read this receipt." }] }],
    });
    if (response.stop_reason === "refusal") return fail(422, "Could not read this receipt.");
    if (!response.parsed_output) return fail(502, "Could not read this receipt. Try a clearer photo.");
    return Response.json({ ok: true, receipt: response.parsed_output });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return fail(503, "ANTHROPIC_API_KEY is not valid.");
    if (e instanceof Anthropic.RateLimitError) return fail(429, "Too many scans right now. Try again in a minute.");
    if (e instanceof Anthropic.APIError) return fail(502, `Scan failed (${e.status ?? "network"}).`);
    throw e;
  }
}

function fail(status: number, error: string) {
  return Response.json({ ok: false, error }, { status });
}
