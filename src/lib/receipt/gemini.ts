import { z } from "zod/v4";
import { ReceiptSchema, receiptInstructions, riyadhToday, type ScannedReceipt } from "./schema";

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

/**
 * Models tried in order. The full Flash model reads best but is often overloaded on the free tier
 * (503 or no answer at all), so it gets a short time box before the faster Lite models take over.
 */
function geminiModels(): { model: string; timeoutMs: number }[] {
  const first = process.env.GEMINI_MODEL || "gemini-flash-latest";
  const chain = [first, "gemini-flash-latest", "gemini-flash-lite-latest", "gemini-3.5-flash-lite"];
  return [...new Set(chain)].map((model) => ({ model, timeoutMs: model.includes("lite") ? 20_000 : 15_000 }));
}

/** Whole scan budget, kept under the route's 60 s maxDuration so the user always gets an answer. */
const SCAN_BUDGET_MS = 50_000;

export async function readWithGemini(data: string, mimeType: string): Promise<ScannedReceipt> {
  const deadline = Date.now() + SCAN_BUDGET_MS;
  let busy = false;
  let rateLimited = false;
  let lastProblem = "";
  for (const { model, timeoutMs } of geminiModels()) {
    const left = deadline - Date.now();
    if (left < 3_000) break;
    let res: Response;
    try {
      res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        signal: AbortSignal.timeout(Math.min(timeoutMs, left)),
        headers: { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY! },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: receiptInstructions(riyadhToday()) }] },
          contents: [{ role: "user", parts: [{ inlineData: { mimeType, data } }, { text: "Read this receipt." }] }],
          generationConfig: {
            responseMimeType: "application/json",
            responseJsonSchema: geminiSchema(),
            temperature: 0,
          },
        }),
      });
    } catch (e) {
      busy = true;
      lastProblem = (e as Error).name === "TimeoutError" ? "no answer in time" : (e as Error).message;
      console.error("Gemini receipt scan failed", model, lastProblem);
      continue;
    }
    if (res.ok) {
      const json = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
      const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
      const parsed = ReceiptSchema.safeParse(safeJson(text));
      if (parsed.success) return parsed.data;
      lastProblem = "answer did not match the receipt format";
      console.error("Gemini receipt answer did not match the schema", model, text.slice(0, 500));
      continue;
    }
    const message = ((await res.json().catch(() => ({}))) as { error?: { message?: string } }).error?.message ?? "";
    lastProblem = `${res.status} ${message}`;
    console.error("Gemini receipt scan failed", model, res.status, message);
    if (res.status === 400 || res.status === 401 || res.status === 403)
      throw new ScanError(503, `Gemini refused the request: ${message || res.status}. Check GEMINI_API_KEY.`);
    if (res.status === 429) rateLimited = true;
    else if (res.status >= 500) busy = true;
    // 404 (model retired) and everything else: try the next model.
  }
  if (rateLimited && !busy) throw new ScanError(429, "Today's free scans are used up. Try again later.");
  if (busy) throw new ScanError(503, "Google's free scanner is busy right now. Try again in a minute.");
  throw new ScanError(502, `Could not read this receipt (${lastProblem || "unknown error"}). Try a clearer photo.`);
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
