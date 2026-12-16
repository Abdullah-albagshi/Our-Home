/**
 * App themes. Colours live in globals.css under [data-theme="<id>"]; this list
 * drives the picker in Settings and the browser/status-bar colour.
 */
export const THEMES = [
  // swatch: [background, primary, accent] for the picker preview
  { id: "warm", mode: "light", swatch: ["#faf5ee", "#c4511a", "#e9a23b"] },
  {
    id: "beagle",
    mode: "light",
    swatch: ["#fffdf6", "#d62828", "#ffd23f"],
    // Pictures you supplied, clipped into public/themes/beagle/.
    art: {
      corner: "/themes/beagle/doghouse.png",
      badge: "/themes/beagle/bird-song.png",
      scatter: [
        "/themes/beagle/walking.png",
        "/themes/beagle/bird-crown.png",
        "/themes/beagle/heart.png",
        "/themes/beagle/sitting.png",
      ],
    },
  },
  { id: "honey", mode: "light", swatch: ["#fff7e3", "#e8a317", "#c8102e"] },
  { id: "blossom", mode: "light", swatch: ["#fff4f7", "#d6336c", "#8fd3c8"] },
  { id: "reef", mode: "dark", swatch: ["#071a2c", "#ff7a1a", "#3fb8e8"] },
  { id: "night", mode: "dark", swatch: ["#0a0d0d", "#14b8a6", "#1c2323"] },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];

/** What the user picked: a theme, or "auto" to follow the phone's light/dark setting. */
export type ThemePref = ThemeId | "auto";
export const AUTO_LIGHT: ThemeId = "warm";
export const AUTO_DARK: ThemeId = "night";

export function prefersDark(): boolean {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches;
}

export function resolveTheme(pref: ThemePref): ThemeId {
  if (pref === "auto") return prefersDark() ? AUTO_DARK : AUTO_LIGHT;
  return pref;
}

/** Optional pictures for a theme: one in the corner, one beside page titles, a few in the background. */
export interface ThemeArt {
  corner?: string;
  badge?: string;
  scatter?: readonly string[];
}

export function themeArt(id: ThemeId): ThemeArt | undefined {
  const theme = themeById(id);
  return "art" in theme ? theme.art : undefined;
}
export const DEFAULT_THEME: ThemeId = "warm";
export const THEME_STORAGE_KEY = "theme";

export function themeById(id: string | null | undefined) {
  return THEMES.find((t) => t.id === id) ?? THEMES.find((t) => t.id === DEFAULT_THEME)!;
}

/** Sets data-theme, the dark class (for shadcn's dark: variants) and the status-bar colour. */
export function applyTheme(pref: ThemePref) {
  if (typeof document === "undefined") return;
  const theme = themeById(resolveTheme(pref));
  const root = document.documentElement;
  root.dataset.theme = theme.id;
  root.classList.toggle("dark", theme.mode === "dark");
  root.style.colorScheme = theme.mode;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme.swatch[0]);
}

export function savedTheme(): ThemePref {
  const saved = typeof localStorage !== "undefined" ? localStorage.getItem(THEME_STORAGE_KEY) : null;
  return saved === "auto" ? "auto" : themeById(saved).id;
}

/**
 * Runs in <head> before the page paints, so a saved dark theme doesn't flash
 * the default light one first. Kept in sync with applyTheme by hand.
 */
export const themeBootScript = `(function(){try{
var t=${JSON.stringify(Object.fromEntries(THEMES.map((t) => [t.id, [t.mode, t.swatch[0]]])))};
var id=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});
if(id==="auto")id=window.matchMedia&&matchMedia("(prefers-color-scheme: dark)").matches?${JSON.stringify(AUTO_DARK)}:${JSON.stringify(AUTO_LIGHT)};
if(!t[id])id=${JSON.stringify(DEFAULT_THEME)};
var r=document.documentElement;r.dataset.theme=id;r.classList.toggle("dark",t[id][0]==="dark");r.style.colorScheme=t[id][0];
var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content",t[id][1]);
}catch(e){}})();`;
