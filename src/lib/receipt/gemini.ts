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
  const schema = z.toJSONSchema(ReceiptSchema) as Record<string, unknown>;
  delete schema.$schema;
  return schema;
}

/** Models tried in order: a busy (503) or rate-limited (429) model falls through to the next one. */
function geminiModels(): string[] {
  const first = process.env.GEMINI_MODEL || "gemini-flash-latest";
  return [...new Set([first, "gemini-flash-latest", "gemini-flash-lite-latest"])];
}

export async function readWithGemini(data: string, mimeType: string): Promise<ScannedReceipt> {
  let lastStatus = 0;
  let lastMessage = "";
  for (const model of geminiModels()) {
    for (let attempt = 0; attempt < 2; attempt++) {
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
      if (res.ok) {
        const json = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
        const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
        try {
          return ReceiptSchema.parse(JSON.parse(text));
        } catch {
          console.error("Gemini receipt answer did not match the schema", model, text.slice(0, 500));
          throw new ScanError(502, "Could not read this receipt. Try a clearer photo.");
        }
      }
      lastStatus = res.status;
      lastMessage = ((await res.json().catch(() => ({}))) as { error?: { message?: string } }).error?.message ?? "";
      console.error("Gemini receipt scan failed", model, res.status, lastMessage);
      if (res.status === 400 || res.status === 401 || res.status === 403)
        throw new ScanError(503, `Gemini refused the request: ${lastMessage || res.status}. Check GEMINI_API_KEY.`);
      if (res.status === 404) break; // model retired: try the next one
      if (res.status !== 429 && res.status < 500) break;
      await new Promise((r) => setTimeout(r, 1500));
    }
  }
  if (lastStatus === 429) throw new ScanError(429, "Today's free scans are used up. Try again later.");
  if (lastStatus === 503) throw new ScanError(503, "Google's free scanner is busy right now. Try again in a minute.");
  throw new ScanError(502, `Scan failed (${lastStatus}${lastMessage ? `: ${lastMessage}` : ""}).`);
}
