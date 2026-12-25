import { brandMark } from "@/lib/brands";
import { cn } from "@/lib/utils";

/** The logo, emoji or first letter of a bill or subscription, on its colour. */
export function BrandTile({ name, provider, className }: { name: string; provider?: string | null; className?: string }) {
  const { bg, fg, text, path } = brandMark(name, provider);
  return (
    <span
      aria-hidden
      className={cn("@container flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-[28%] ring-1 ring-foreground/10 leading-none font-bold", className)}
      style={{ background: bg, color: fg }}
    >
      {path ? (
        <svg viewBox="0 0 24 24" fill="currentColor" className="size-[58%]">
          <path d={path} />
        </svg>
      ) : (
        <span style={{ fontSize: text.length > 2 ? "34cqw" : text.length > 1 ? "46cqw" : "54cqw" }}>{text}</span>
      )}
    </span>
  );
}
