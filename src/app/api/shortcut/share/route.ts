import { messages } from "@/lib/push/messages";
import { notifyHousehold } from "@/lib/push/notify";
import { adminClient, pushConfigError } from "@/lib/push/server";
import { guessShareKind, parseSharedGroceries, sharedDraft, type ShareKind } from "@/lib/share";
import { addGroceriesWithKey, anonClient, bearer, fail, hasArabic, keyError, type Lang } from "@/lib/shortcut-server";

/**
 * Share to the app from any iPhone app (the share-sheet script in Settings). Same personal
 * key as Siri and Apple Pay.
 *
 *   POST /api/shortcut/share
 *   Authorization: Bearer <personal key from Settings>
 *   {
 *     "kind": "grocery" | "todo" | "document" | "sticker" | "auto",
 *     "title": "…", "text": "a WhatsApp message", "url": "https://…",
 *     "files": [{ "data": "<base64>", "name": "photo.jpg", "type": "image/jpeg" }]   // documents, stickers
 *   }
 *   → { ok, kind, message: "Added milk and eggs" }
 */

export const maxDuration = 30;

// Same private bucket the app keeps receipts and document photos in (RECEIPTS_BUCKET).
const RECEIPTS_BUCKET = "receipts";

const MAX_FILES = 6;
const MAX_FILE_BYTES = 8 * 1024 * 1024;
const FILE_TYPES = /^(image\/(jpeg|png|heic|heif|webp)|application\/pdf)$/;

interface SharedFile {
  data: string;
  name?: string;
  type?: string;
}

const STICKER_TYPES = /^image\/(png|webp|jpeg|gif)$/;
const MAX_STICKERS = 30;
const MAX_STICKER_BYTES = 2 * 1024 * 1024;

const str = (v: unknown) => (typeof v === "string" ? v : "");

export async function POST(request: Request) {
  const supabase = anonClient();
  if (!supabase) return fail(500, "Supabase is not configured");
  const token = bearer(request);
  if (!token) return fail(401, "Missing key. Add the header Authorization: Bearer <your key>.");

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return fail(400, "The request body must be JSON.");
  }

  const title = str(body.title).slice(0, 500);
  const text = str(body.text).slice(0, 8000);
  const url = str(body.url).slice(0, 2000);
  const allFiles = (Array.isArray(body.files) ? body.files : []).filter(
    (f): f is SharedFile => !!f && typeof f === "object" && typeof (f as SharedFile).data === "string",
  );
  const files = allFiles.slice(0, MAX_FILES);
  const lang: Lang = body.lang === "en" || body.lang === "ar" ? body.lang : hasArabic(title + text) ? "ar" : "en";
  const ar = lang === "ar";

  if (body.kind === "sticker") return addStickers(supabase, token, allFiles.slice(0, MAX_STICKERS), ar);
  const kind: ShareKind =
    body.kind === "grocery" || body.kind === "todo" || body.kind === "document"
      ? body.kind
      : guessShareKind({ title, text, url, hasFile: files.length > 0 });

  if (kind === "grocery") {
    const items = parseSharedGroceries([title, text].filter(Boolean).join("\n"));
    if (!items.length) return fail(422, ar ? "ما لقيت أغراض أضيفها." : "I couldn't find any items to add.");
    const result = await addGroceriesWithKey(supabase, token, items, lang);
    if ("error" in result) return result.error;
    return Response.json({ ok: true, kind, ...result }, { status: 201 });
  }

  const draft = sharedDraft({ title, text, url });

  if (kind === "todo") {
    if (!draft.title) return fail(422, ar ? "ما فيه نص أسوي منه مهمة." : "There's no text to make a to-do from.");
    const { data, error } = await supabase.rpc("shortcut_add_todo", { p_token: token, p_title: draft.title, p_notes: draft.notes || null });
    if (error) return keyError(error.code, error.message);
    const todo = data as { id: string; household_id: string; user_id: string; display_name: string | null; title: string };
    if (!pushConfigError()) {
      try {
        await notifyHousehold(todo.household_id, { kind: "todos", exceptUser: todo.user_id }, (l) =>
          messages.todoAssigned(l, todo.display_name || "…", todo.title, true),
        );
      } catch (e) {
        console.error("share push failed", (e as Error).message);
      }
    }
    return Response.json(
      { ok: true, kind, id: todo.id, message: ar ? `أضفت المهمة: ${todo.title}` : `Added the to-do: ${todo.title}` },
      { status: 201 },
    );
  }

  // Document: upload the files into the household's folder, then create it with them.
  const docTitle = draft.title || (ar ? "مستند" : "Document");
  const decoded: { bytes: Buffer; name: string; type: string }[] = [];
  for (const [i, f] of files.entries()) {
    const type = str(f.type) || "image/jpeg";
    if (!FILE_TYPES.test(type)) return fail(415, ar ? "نوع الملف غير مدعوم. أرسل صورة أو PDF." : "Send a photo or a PDF.");
    const bytes = Buffer.from(f.data.replace(/^data:[^,]*,/, ""), "base64");
    if (!bytes.length) continue;
    if (bytes.length > MAX_FILE_BYTES) return fail(413, ar ? "الملف كبير، الحد ٨ ميجا." : "That file is too big (8 MB max).");
    const ext = type === "application/pdf" ? "pdf" : (type.split("/")[1] ?? "jpg").replace("jpeg", "jpg");
    decoded.push({ bytes, type, name: str(f.name).slice(0, 120) || `${docTitle.slice(0, 40)}-${i + 1}.${ext}` });
  }

  const paths: string[] = [];
  if (decoded.length) {
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return fail(500, "SUPABASE_SERVICE_ROLE_KEY is not set, so files can't be saved.");
    const { data: householdId, error } = await supabase.rpc("shortcut_household", { p_token: token });
    if (error) return keyError(error.code, error.message);
    const storage = adminClient().storage.from(RECEIPTS_BUCKET);
    for (const f of decoded) {
      const ext = f.name.includes(".") ? f.name.split(".").pop() : "jpg";
      const path = `${householdId}/documents/shared/${crypto.randomUUID()}.${ext}`;
      const up = await storage.upload(path, f.bytes, { contentType: f.type });
      if (up.error) {
        if (paths.length) await storage.remove(paths);
        return fail(500, up.error.message);
      }
      paths.push(path);
    }
  }

  const { data, error } = await supabase.rpc("shortcut_add_document", {
    p_token: token,
    p_title: docTitle,
    p_notes: draft.notes || null,
    p_paths: paths,
    p_file_names: decoded.map((f) => f.name),
    p_mime_types: decoded.map((f) => f.type),
  });
  if (error) {
    if (paths.length) await adminClient().storage.from(RECEIPTS_BUCKET).remove(paths);
    return keyError(error.code, error.message);
  }
  const doc = data as { id: string; title: string; files: number };
  const message = ar
    ? `حفظت المستند: ${doc.title}${doc.files ? ` (${doc.files} ${doc.files > 1 ? "ملفات" : "ملف"})` : ""}. حدد نوعه وتاريخ انتهائه من التطبيق.`
    : `Saved the document: ${doc.title}${doc.files ? ` (${doc.files} file${doc.files > 1 ? "s" : ""})` : ""}. Set its type and expiry in the app.`;
  return Response.json({ ok: true, kind, id: doc.id, message }, { status: 201 });
}

/** Shared pictures become the household's chat stickers (receipts/<household>/stickers/). */
async function addStickers(supabase: NonNullable<ReturnType<typeof anonClient>>, token: string, files: SharedFile[], ar: boolean) {
  if (!files.length) return fail(422, ar ? "ما فيه صورة أسويها ملصق." : "There's no picture to make a sticker from.");
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return fail(500, "SUPABASE_SERVICE_ROLE_KEY is not set, so files can't be saved.");
  const decoded: { bytes: Buffer; type: string }[] = [];
  for (const f of files) {
    const type = str(f.type) || "image/png";
    if (!STICKER_TYPES.test(type)) return fail(415, ar ? "الملصق لازم يكون صورة PNG أو WebP." : "A sticker must be a PNG or WebP picture.");
    const bytes = Buffer.from(f.data.replace(/^data:[^,]*,/, ""), "base64");
    if (!bytes.length) continue;
    if (bytes.length > MAX_STICKER_BYTES) return fail(413, ar ? "الملصق كبير، الحد ٢ ميجا." : "That sticker is too big (2 MB max).");
    decoded.push({ bytes, type });
  }
  if (!decoded.length) return fail(422, ar ? "ما فيه صورة أسويها ملصق." : "There's no picture to make a sticker from.");

  const { data: householdId, error } = await supabase.rpc("shortcut_household", { p_token: token });
  if (error) return keyError(error.code, error.message);
  const storage = adminClient().storage.from(RECEIPTS_BUCKET);
  const paths: string[] = [];
  for (const f of decoded) {
    const ext = f.type.split("/")[1].replace("jpeg", "jpg");
    const path = `${householdId}/stickers/${crypto.randomUUID()}.${ext}`;
    const up = await storage.upload(path, f.bytes, { contentType: f.type });
    if (up.error) {
      if (paths.length) await storage.remove(paths);
      return fail(500, up.error.message);
    }
    paths.push(path);
  }
  const added = await supabase.rpc("shortcut_add_stickers", { p_token: token, p_paths: paths });
  if (added.error) {
    await storage.remove(paths);
    return keyError(added.error.code, added.error.message);
  }
  const n = paths.length;
  const message = ar
    ? n === 1
      ? "أضفت الملصق لملصقاتكم ⭐ تلقاه في المحادثة ← الملصقات ← ملصقات البيت."
      : `أضفت ${n} ملصقات ⭐ تلقاها في المحادثة ← الملصقات ← ملصقات البيت.`
    : `Added ${n === 1 ? "the sticker" : `${n} stickers`} ⭐ Find ${n === 1 ? "it" : "them"} in Chat → Stickers → Home stickers.`;
  return Response.json({ ok: true, kind: "sticker", added: n, message }, { status: 201 });
}
