"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useUserId } from "./auth";
import { useHousehold } from "./queries";
import { pushRecent, stickerEntries } from "./sticker-packs";
import { db, RECEIPTS_BUCKET } from "./supabase";

/**
 * The household's own chat stickers (table chat_stickers, files under
 * <household>/stickers/ in the receipts bucket). Both people in the home share them.
 */

export interface HouseSticker {
  id: string;
  household_id: string;
  created_by: string | null;
  image_path: string;
  created_at: string;
}

export const stickerKeys = { all: (householdId: string) => ["stickers", householdId] as const };

export function useHouseStickers() {
  const household = useHousehold();
  return useQuery({
    queryKey: stickerKeys.all(household.id),
    queryFn: async () => {
      const { data, error } = await db()
        .from("chat_stickers")
        .select("*")
        .eq("household_id", household.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as HouseSticker[];
    },
  });
}

const STICKER_SIZE = 512;
/** Animated WhatsApp stickers are .webp files; under this size they're kept as they are. */
const KEEP_AS_IS_BYTES = 1024 * 1024;

/**
 * Makes a picture sticker-sized. WebP stickers (what WhatsApp uses, and the only kind
 * that can move) are kept as they are; anything else becomes a 512px PNG, which keeps
 * a see-through background (for example a subject lifted from a photo on iPhone).
 */
export async function prepareSticker(file: Blob): Promise<Blob> {
  if (file.type === "image/webp" && file.size <= KEEP_AS_IS_BYTES) return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, STICKER_SIZE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
    if (blob) return blob;
  } catch {
    // Not a picture the browser can draw.
  }
  throw new Error("not-an-image");
}

const extFor = (type: string) => (type === "image/webp" ? "webp" : type === "image/gif" ? "gif" : "png");

/** Stickers inside a WhatsApp chat export (.zip), as files. */
export async function stickersFromZip(zip: File): Promise<File[]> {
  const { unzipSync } = await import("fflate");
  const all = unzipSync(new Uint8Array(await zip.arrayBuffer()), {
    filter: (f) => /\.(webp|png)$/i.test(f.name),
  });
  return stickerEntries(Object.keys(all))
    .slice(0, 300)
    .map((name) => {
      const type = /\.webp$/i.test(name) ? "image/webp" : "image/png";
      return new File([all[name] as BlobPart], name.split("/").pop()!, { type });
    });
}

const isZip = (f: File) => /\.zip$/i.test(f.name) || f.type === "application/zip" || f.type === "application/x-zip-compressed";

/** Adds pictures, or the stickers in a WhatsApp export zip, to the household's stickers. */
export function useAddStickers() {
  const household = useHousehold();
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (input: File[]) => {
      const files: File[] = [];
      for (const f of input) {
        if (isZip(f)) files.push(...(await stickersFromZip(f)));
        else files.push(f);
      }
      let added = 0;
      let skipped = 0;
      for (const f of files) {
        let blob: Blob;
        try {
          blob = await prepareSticker(f);
        } catch {
          skipped++;
          continue;
        }
        const path = `${household.id}/stickers/${crypto.randomUUID()}.${extFor(blob.type)}`;
        const up = await db().storage.from(RECEIPTS_BUCKET).upload(path, blob, { contentType: blob.type });
        if (up.error) throw up.error;
        const { error } = await db().from("chat_stickers").insert({ household_id: household.id, created_by: userId, image_path: path });
        if (error) {
          await db().storage.from(RECEIPTS_BUCKET).remove([path]);
          throw error;
        }
        added++;
      }
      return { added, skipped, found: files.length };
    },
    onSettled: () => client.invalidateQueries({ queryKey: stickerKeys.all(household.id) }),
  });
}

/** Puts a sticker someone sent back into the pack (the file is already in storage). */
export function useKeepSticker() {
  const household = useHousehold();
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (path: string) => {
      const { error } = await db().from("chat_stickers").insert({ household_id: household.id, created_by: userId, image_path: path });
      if (error) throw error;
    },
    onSettled: () => client.invalidateQueries({ queryKey: stickerKeys.all(household.id) }),
  });
}

/**
 * Removes a sticker from the pack. Its file stays, because messages that already
 * used it still show it.
 */
export function useRemoveSticker() {
  const household = useHousehold();
  const client = useQueryClient();
  const key = stickerKeys.all(household.id);
  return useMutation({
    mutationFn: async (s: HouseSticker) => {
      const { error } = await db().from("chat_stickers").delete().eq("id", s.id);
      if (error) throw error;
    },
    onMutate: (s) => client.setQueryData<HouseSticker[]>(key, (old) => old?.filter((x) => x.id !== s.id)),
    onSettled: () => client.invalidateQueries({ queryKey: key }),
  });
}

/** A picture on the clipboard (after Copy in Photos, Safari or another app), if any. */
export async function clipboardImage(): Promise<File | null> {
  if (!navigator.clipboard?.read) return null;
  const items = await navigator.clipboard.read();
  for (const item of items) {
    const type = item.types.find((t) => t.startsWith("image/"));
    if (type) {
      const blob = await item.getType(type);
      return new File([blob], `pasted.${extFor(type)}`, { type });
    }
  }
  return null;
}

// Recently sent stickers, on this phone.
const RECENT_KEY = "chat.stickers.recent";

function readRecent(): string[] {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]") as string[];
  } catch {
    return [];
  }
}

export function useRecentStickers() {
  const [recent, setRecent] = useState<string[]>(() => (typeof window === "undefined" ? [] : readRecent()));
  return {
    recent,
    remember: (value: string) => {
      const next = pushRecent(readRecent(), value);
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      setRecent(next);
    },
  };
}
