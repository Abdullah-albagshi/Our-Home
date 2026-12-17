"use client";

import { useFileUrl } from "@/lib/queries";
import { cn } from "@/lib/utils";

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return (parts.length > 1 ? parts[0][0] + parts[1][0] : (parts[0] ?? "?").slice(0, 2)).toUpperCase();
}

function AvatarImage({ path, name, className }: { path: string; name: string; className?: string }) {
  const url = useFileUrl(path);
  if (!url.data) return <Initials name={name} className={className} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url.data} alt={name} className={cn("rounded-full object-cover", className)} />;
}

function Initials({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary",
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}

/** A member's photo, or their initials when they haven't added one. */
export function Avatar({ name, path, className }: { name: string; path?: string | null; className?: string }) {
  const size = cn("size-8 shrink-0", className);
  return path ? <AvatarImage path={path} name={name} className={size} /> : <Initials name={name} className={size} />;
}
