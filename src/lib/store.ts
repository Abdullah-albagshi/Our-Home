import { create } from "zustand";
import { savedLocale, setAppLocale, type AppLocale } from "./i18n";
import { applyTheme, resolveTheme, savedTheme, THEME_STORAGE_KEY, type ThemeId, type ThemePref } from "./themes";

interface AppState {
  locale: AppLocale;
  theme: ThemePref;
  /** The theme actually showing ("auto" resolved to light or dark). */
  resolved: ThemeId;
  setTheme: (t: ThemePref) => void;
  hydrate: () => void;
  setLocale: (l: AppLocale) => Promise<void>;
}

export const useAppStore = create<AppState>((set, get) => ({
  locale: "ar",
  theme: "warm",
  resolved: "warm",
  setTheme: (theme) => {
    applyTheme(theme);
    localStorage.setItem(THEME_STORAGE_KEY, theme);
    set({ theme, resolved: resolveTheme(theme) });
  },
  hydrate: () => {
    const locale = savedLocale();
    void setAppLocale(locale);
    const theme = savedTheme();
    applyTheme(theme);
    set({ locale, theme, resolved: resolveTheme(theme) });
    // "Auto" follows the phone switching between light and dark.
    window.matchMedia?.("(prefers-color-scheme: dark)").addEventListener("change", () => {
      if (get().theme !== "auto") return;
      applyTheme("auto");
      set({ resolved: resolveTheme("auto") });
    });
  },
  setLocale: async (locale) => {
    await setAppLocale(locale);
    set({ locale });
  },
}));
