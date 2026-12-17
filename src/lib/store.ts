import { create } from "zustand";
import { savedLocale, setAppLocale, type AppLocale } from "./i18n";
import {
  applyTheme,
  loadCustomThemes,
  saveCustomThemes,
  savedTheme,
  THEME_STORAGE_KEY,
  type CustomTheme,
  type ThemeId,
  type ThemePref,
} from "./themes";

interface AppState {
  locale: AppLocale;
  theme: ThemePref;
  /** The built-in theme whose shapes and doodles are showing ("auto" and custom themes resolved). */
  resolved: ThemeId;
  dark: boolean;
  /** Themes made on this device. */
  customThemes: CustomTheme[];
  setTheme: (t: ThemePref) => void;
  /** Adds or replaces a custom theme and switches to it. */
  saveCustomTheme: (theme: CustomTheme) => void;
  deleteCustomTheme: (id: string) => void;
  hydrate: () => void;
  setLocale: (l: AppLocale) => Promise<void>;
}

export const useAppStore = create<AppState>((set, get) => ({
  locale: "ar",
  theme: "warm",
  resolved: "warm",
  dark: false,
  customThemes: [],
  setTheme: (theme) => {
    const { base, dark } = applyTheme(theme, get().customThemes);
    localStorage.setItem(THEME_STORAGE_KEY, theme);
    set({ theme, resolved: base, dark });
  },
  saveCustomTheme: (custom) => {
    const list = get().customThemes;
    const customThemes = list.some((c) => c.id === custom.id)
      ? list.map((c) => (c.id === custom.id ? custom : c))
      : [...list, custom];
    saveCustomThemes(customThemes);
    set({ customThemes });
    get().setTheme(custom.id as ThemePref);
  },
  deleteCustomTheme: (id) => {
    const customThemes = get().customThemes.filter((c) => c.id !== id);
    saveCustomThemes(customThemes);
    set({ customThemes });
    if (get().theme === id) get().setTheme(customThemes.at(-1)?.id as ThemePref ?? "warm");
  },
  hydrate: () => {
    const locale = savedLocale();
    void setAppLocale(locale);
    const customThemes = loadCustomThemes();
    const theme = savedTheme(customThemes);
    const { base, dark } = applyTheme(theme, customThemes);
    set({ locale, theme, resolved: base, dark, customThemes });
    // "Auto" follows the phone switching between light and dark.
    window.matchMedia?.("(prefers-color-scheme: dark)").addEventListener("change", () => {
      if (get().theme !== "auto") return;
      const next = applyTheme("auto");
      set({ resolved: next.base, dark: next.dark });
    });
  },
  setLocale: async (locale) => {
    await setAppLocale(locale);
    set({ locale });
  },
}));
