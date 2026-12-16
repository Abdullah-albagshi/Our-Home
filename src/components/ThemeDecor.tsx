"use client";

import {
  Bird,
  Bone,
  Cloud,
  Fish,
  Flower,
  Flower2,
  Heart,
  Hexagon,
  House,
  Leaf,
  type LucideIcon,
  Moon,
  PawPrint,
  Shell,
  Sparkles,
  Star,
  Sun,
  Waves,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { themeById, type ThemeId } from "@/lib/themes";
import { cn } from "@/lib/utils";

/**
 * Original doodle motifs per theme (no copyrighted characters). Each entry is
 * an icon and the colour it is drawn in.
 */
const MOTIFS: Record<ThemeId, { icon: LucideIcon; color: string }[]> = {
  warm: [
    { icon: Leaf, color: "var(--primary)" },
    { icon: Sun, color: "#e9a23b" },
    { icon: Heart, color: "var(--primary)" },
  ],
  beagle: [
    { icon: PawPrint, color: "var(--foreground)" },
    { icon: Bone, color: "var(--foreground)" },
    { icon: House, color: "var(--primary)" },
    { icon: Bird, color: "#e8b400" },
    { icon: Cloud, color: "var(--foreground)" },
  ],
  honey: [
    { icon: Hexagon, color: "#e8a317" },
    { icon: Flower, color: "#c8102e" },
    { icon: Hexagon, color: "#c98a10" },
    { icon: Leaf, color: "#5c8a2e" },
  ],
  blossom: [
    { icon: Flower2, color: "var(--primary)" },
    { icon: Heart, color: "var(--primary)" },
    { icon: Sparkles, color: "#5fb8aa" },
    { icon: Flower, color: "#e888aa" },
  ],
  reef: [
    { icon: Fish, color: "var(--primary)" },
    { icon: Shell, color: "#f4b183" },
    { icon: Waves, color: "#3fb8e8" },
    { icon: Fish, color: "#3fb8e8" },
  ],
  night: [
    { icon: Star, color: "var(--primary)" },
    { icon: Moon, color: "var(--muted-foreground)" },
    { icon: Sparkles, color: "var(--primary)" },
  ],
};

// Fixed scatter so the pattern is stable between renders and devices: [top %, left %, size px, rotation deg].
const SPOTS: [number, number, number, number][] = [
  [3, 6, 34, -14],
  [9, 78, 26, 18],
  [18, 40, 22, 8],
  [24, 90, 38, -8],
  [31, 3, 28, 22],
  [39, 62, 24, -20],
  [46, 24, 36, 12],
  [53, 85, 26, -4],
  [61, 8, 22, 16],
  [67, 48, 32, -12],
  [74, 92, 24, 6],
  [81, 20, 30, -18],
  [88, 66, 26, 14],
  [94, 38, 22, -6],
];

/** Scattered motifs behind the app, plus the theme's own picture if it has one. */
export function ThemeBackdrop() {
  const theme = themeById(useAppStore((s) => s.theme));
  const motifs = MOTIFS[theme.id];
  // Optional `art` on a theme in src/lib/themes.ts: a picture of your own in public/themes/.
  const art = (theme as { art?: string }).art;

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {SPOTS.map(([top, left, size, rotate], i) => {
        const { icon: Icon, color } = motifs[i % motifs.length];
        return (
          <Icon
            key={i}
            className={cn("absolute", theme.mode === "dark" ? "opacity-[0.14]" : "opacity-[0.12]")}
            style={{ top: `${top}%`, left: `${left}%`, width: size, height: size, rotate: `${rotate}deg`, color }}
            strokeWidth={1.75}
          />
        );
      })}
      {art && (
        // Your own picture for the theme, bottom corner above the tab bar.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={art} alt="" className="absolute end-2 bottom-20 w-36 max-w-[35vw] opacity-90" />
      )}
    </div>
  );
}

/** A small cluster of the theme's motifs beside page titles. */
export function ThemeBadge() {
  const theme = themeById(useAppStore((s) => s.theme));
  const motifs = MOTIFS[theme.id].slice(0, 3);
  return (
    <span aria-hidden className="inline-flex items-center gap-0.5">
      {motifs.map(({ icon: Icon, color }, i) => (
        <Icon key={i} className="size-4" style={{ color, rotate: `${(i - 1) * 14}deg` }} strokeWidth={2} />
      ))}
    </span>
  );
}
