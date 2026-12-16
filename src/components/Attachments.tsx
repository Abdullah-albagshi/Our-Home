"use client";

import { Camera, FileText, X } from "lucide-react";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { useAttachments, useDeleteAttachment, useFileUrl, type AttachmentOwner } from "@/lib/queries";
import type { Attachment } from "@/lib/types";

/** Pick receipt photos (camera on phones) and preview the ones not yet uploaded. */
export function FilePicker({ label, files, onChange }: { label: string; files: File[]; onChange: (f: File[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="grid gap-2">
      <input
        ref={input}
        type="file"
        accept="image/*,application/pdf"
        multiple
        hidden
        onChange={(e) => {
          onChange([...files, ...Array.from(e.target.files ?? [])]);
          e.target.value = "";
        }}
      />
      <Button type="button" variant="outline" onClick={() => input.current?.click()}>
        <Camera /> {label}
      </Button>
      {files.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {files.map((f, i) => (
            <div key={i} className="relative size-16 overflow-hidden rounded-md border bg-muted">
              {f.type.startsWith("image/") ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={URL.createObjectURL(f)} alt={f.name} className="size-full object-cover" />
              ) : (
                <FileText className="m-auto mt-5 size-6 text-muted-foreground" />
              )}
              <button
                type="button"
                className="absolute end-0.5 top-0.5 rounded-full bg-black/70 p-0.5"
                onClick={() => onChange(files.filter((_, j) => j !== i))}
              >
                <X className="size-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function AttachmentThumb({ a, onDelete }: { a: Attachment; onDelete?: () => void }) {
  const { data: url } = useFileUrl(a.storage_path);
  const isImage = a.mime_type?.startsWith("image/");
  return (
    <div className="relative size-20 overflow-hidden rounded-md border bg-muted">
      <a href={url} target="_blank" rel="noreferrer" className="block size-full">
        {isImage && url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={a.file_name ?? ""} className="size-full object-cover" />
        ) : (
          <FileText className="m-auto mt-7 size-6 text-muted-foreground" />
        )}
      </a>
      {onDelete && (
        <button type="button" className="absolute end-0.5 top-0.5 rounded-full bg-black/70 p-0.5" onClick={onDelete}>
          <X className="size-3" />
        </button>
      )}
    </div>
  );
}

/** Files already saved for a purchase or warranty. Tap to open full size. */
export function SavedAttachments({ owner, editable }: { owner: AttachmentOwner; editable?: boolean }) {
  const { t } = useTranslation();
  const { data } = useAttachments(owner);
  const del = useDeleteAttachment();
  if (!data?.length) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {data.map((a) => (
        <AttachmentThumb
          key={a.id}
          a={a}
          onDelete={editable ? () => confirm(t("common.confirmDelete")) && del.mutate(a) : undefined}
        />
      ))}
    </div>
  );
}
