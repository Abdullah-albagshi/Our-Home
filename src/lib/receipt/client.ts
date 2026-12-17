import { supabase } from "../supabase";
import type { ScannedReceipt } from "./schema";

/** Shrinks a phone photo so the upload is quick and stays under the server limit. */
export async function shrinkImage(file: File, maxSide = 2000, quality = 0.85): Promise<Blob> {
  if (!file.type.startsWith("image/")) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", quality));
    return blob ?? file;
  } catch {
    return file;
  }
}

/** Sends a receipt photo (or PDF) to the server and returns what it read. Throws with a readable message. */
export async function scanReceipt(file: File): Promise<ScannedReceipt> {
  const token = (await supabase?.auth.getSession())?.data.session?.access_token;
  if (!token) throw new Error("Not signed in");
  const body = new FormData();
  const blob = await shrinkImage(file);
  body.append("file", blob, blob === file ? file.name : "receipt.jpg");
  const res = await fetch("/api/scan/receipt", { method: "POST", headers: { authorization: `Bearer ${token}` }, body });
  const json = (await res.json().catch(() => ({}))) as { receipt?: ScannedReceipt; error?: string };
  if (!res.ok || !json.receipt) throw new Error(json.error ?? `HTTP ${res.status}`);
  return json.receipt;
}
