import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { adminClient } from "@/lib/push/server";
import { readWithGemini, ScanError } from "@/lib/receipt/gemini";
import { ReceiptSchema, receiptInstructions, riyadhToday, type ScannedReceipt } from "@/lib/receipt/schema";

/**
 * Reads a photo of a receipt and returns the store, date, total and line items.
 *
 *   POST /api/scan/receipt
 *   Authorization: Bearer <Supabase access token>
 *   multipart/form-data with "file" (JPEG/PNG/WebP image or PDF)
 *
 * Uses Google Gemini when GEMINI_API_KEY is set (free tier), otherwise Claude with ANTHROPIC_API_KEY.
 * Also needs SUPABASE_SERVICE_ROLE_KEY, to check the caller is signed in.
 */
export const maxDuration = 60;

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
type ImageType = (typeof IMAGE_TYPES)[number];
const MAX_BYTES = 4 * 1024 * 1024;

export async function POST(request: Request) {
  const useGemini = !!process.env.GEMINI_API_KEY;
  if (!useGemini && !process.env.ANTHROPIC_API_KEY)
    return fail(503, "Receipt scanning is not set up yet (add GEMINI_API_KEY or ANTHROPIC_API_KEY in Vercel).");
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
  const isPdf = file.type === "application/pdf";
  if (!isPdf && !IMAGE_TYPES.includes(file.type as ImageType)) return fail(415, "Use a JPEG, PNG or WebP photo, or a PDF.");

  const data = Buffer.from(await file.arrayBuffer()).toString("base64");
  try {
    const receipt = useGemini ? await readWithGemini(data, file.type) : await readWithClaude(data, file.type);
    return Response.json({ ok: true, receipt });
  } catch (e) {
    if (e instanceof ScanError) return fail(e.status, e.message);
    if (e instanceof Anthropic.AuthenticationError) return fail(503, "ANTHROPIC_API_KEY is not valid.");
    if (e instanceof Anthropic.RateLimitError) return fail(429, "Too many scans right now. Try again in a minute.");
    if (e instanceof Anthropic.APIError) return fail(502, `Scan failed (${e.status ?? "network"}).`);
    throw e;
  }
}

async function readWithClaude(data: string, mimeType: string): Promise<ScannedReceipt> {
  const media: Anthropic.Beta.BetaContentBlockParam =
    mimeType === "application/pdf"
      ? { type: "document", source: { type: "base64", media_type: "application/pdf", data } }
      : { type: "image", source: { type: "base64", media_type: mimeType as ImageType, data } };
  const response = await new Anthropic().beta.messages.parse({
    model: "claude-opus-5-5",
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "medium", format: betaZodOutputFormat(ReceiptSchema) },
    system: receiptInstructions(riyadhToday()),
    messages: [{ role: "user", content: [media, { type: "text", text: "Read this receipt." }] }],
  });
  if (response.stop_reason === "refusal") throw new ScanError(422, "Could not read this receipt.");
  if (!response.parsed_output) throw new ScanError(502, "Could not read this receipt. Try a clearer photo.");
  return response.parsed_output;
}

function fail(status: number, error: string) {
  return Response.json({ ok: false, error }, { status });
}
