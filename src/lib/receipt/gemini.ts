import { z } from "zod/v4";
import { ReceiptSchema, RECEIPT_INSTRUCTIONS, type ScannedReceipt } from "./schema";

/**
 * Reads a receipt with Google's Gemini API (free tier available).
 * Needs GEMINI_API_KEY from aistudio.google.com; GEMINI_MODEL overrides the model.
 */
export class ScanError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** The receipt schema as plain JSON Schema for Gemini's structured output (no $schema key). */
export function geminiSchema(): Record<string, unknown> {
  const { $schema: _ignored, ...schema } = z.toJSONSchema(ReceiptSchema) as Record<string, unknown>;
  return schema;
}

export async function readWithGemini(data: string, mimeType: string): Promise<ScannedReceipt> {
  const model = process.env.GEMINI_MODEL || "gemini-flash-latest";
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY! },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: RECEIPT_INSTRUCTIONS }] },
      contents: [{ role: "user", parts: [{ inlineData: { mimeType, data } }, { text: "Read this receipt." }] }],
      generationConfig: {
        responseMimeType: "application/json",
        responseJsonSchema: geminiSchema(),
        temperature: 0,
      },
    }),
  });
  if (res.status === 429) throw new ScanError(429, "Today's free scans are used up. Try again later.");
  if (res.status === 400 || res.status === 401 || res.status === 403) {
    const msg = ((await res.json().catch(() => ({}))) as { error?: { message?: string } }).error?.message;
    throw new ScanError(503, `Gemini refused the request: ${msg ?? res.status}. Check GEMINI_API_KEY.`);
  }
  if (!res.ok) throw new ScanError(502, `Scan failed (${res.status}).`);

  const json = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  try {
    return ReceiptSchema.parse(JSON.parse(text));
  } catch {
    throw new ScanError(502, "Could not read this receipt. Try a clearer photo.");
  }
}
