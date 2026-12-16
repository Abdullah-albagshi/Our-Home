import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Readable text for any thrown value, including Supabase errors (plain objects with a message). */
export function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (err && typeof err === "object" && "message" in err && typeof err.message === "string") return err.message;
  return String(err);
}

/** Apple Maps link for a place (opens the Maps app on iPhone, the web map elsewhere). */
export function mapsUrl(name: string | null, lat: number | null, lng: number | null): string | null {
  if (lat != null && lng != null) {
    return `https://maps.apple.com/?ll=${lat},${lng}${name ? `&q=${encodeURIComponent(name)}` : ""}`;
  }
  return name ? `https://maps.apple.com/?q=${encodeURIComponent(name)}` : null;
}
