import { BRAND_PATHS } from "./brand-paths";
import { readableOn } from "./theme-colors";
import type { BillCycle } from "./home-types";

/** How a bill or subscription is drawn: a logo, an emoji, or a short text, on its colour. */
export interface BrandMark {
  bg: string;
  fg: string;
  /** Short text or emoji, for the ones without a logo. */
  text: string;
  path?: string;
}

interface Brand {
  key: string;
  /** Shown on the quick-pick button and used as the bill's name. */
  en: string;
  ar: string;
  /** Lower-case words that recognise it in a typed name or company. */
  match: string[];
  bg: string;
  fg?: string;
  text: string;
  path?: keyof typeof BRAND_PATHS;
  category?: string;
  cycle?: BillCycle;
  /** Recognised, but not offered as a quick pick. */
  hidden?: boolean;
}

// More specific names come before shorter ones they contain ("YouTube Music" before "YouTube").
export const SUBSCRIPTIONS: Brand[] = [
  { key: "netflix", en: "Netflix", ar: "نتفليكس", match: ["netflix", "نتفلكس", "نتفليكس"], bg: "#e50914", fg: "#ffffff", text: "N", path: "netflix" },
  { key: "shahid", en: "Shahid", ar: "شاهد", match: ["shahid", "شاهد"], bg: "#0b1f2a", fg: "#1ce783", text: "S" },
  { key: "youtubemusic", en: "YouTube Music", ar: "يوتيوب ميوزك", match: ["youtube music", "يوتيوب ميوزك"], bg: "#ff0000", fg: "#ffffff", text: "YM", path: "youtubemusic", hidden: true },
  { key: "youtube", en: "YouTube Premium", ar: "يوتيوب بريميوم", match: ["youtube", "يوتيوب"], bg: "#ff0000", fg: "#ffffff", text: "YT", path: "youtube" },
  { key: "spotify", en: "Spotify", ar: "سبوتيفاي", match: ["spotify", "سبوتيفاي"], bg: "#1ed760", text: "S", path: "spotify" },
  { key: "icloud", en: "iCloud+", ar: "آيكلاود+", match: ["icloud", "ايكلاود", "آيكلاود"], bg: "#3693f3", fg: "#ffffff", text: "iC", path: "icloud" },
  { key: "applemusic", en: "Apple Music", ar: "أبل ميوزك", match: ["apple music", "أبل ميوزك", "ابل ميوزك"], bg: "#fa243c", fg: "#ffffff", text: "♪", path: "applemusic" },
  { key: "appletv", en: "Apple TV+", ar: "أبل تي في+", match: ["apple tv", "أبل تي في", "ابل تي في"], bg: "#111111", text: "tv", path: "appletv" },
  { key: "chatgpt", en: "ChatGPT", ar: "شات جي بي تي", match: ["chatgpt", "openai", "شات جي بي تي"], bg: "#10a37f", fg: "#ffffff", text: "GPT" },
  { key: "claude", en: "Claude", ar: "كلود", match: ["claude", "anthropic", "كلود"], bg: "#d97757", fg: "#ffffff", text: "C", path: "claude" },
  { key: "gemini", en: "Google AI", ar: "قوقل AI", match: ["gemini", "google ai", "قوقل ai"], bg: "#8e75b2", fg: "#ffffff", text: "G", path: "googlegemini", hidden: true },
  { key: "google", en: "Google One", ar: "قوقل ون", match: ["google", "قوقل", "جوجل"], bg: "#4285f4", fg: "#ffffff", text: "G", path: "google" },
  { key: "prime", en: "Amazon Prime", ar: "أمازون برايم", match: ["amazon", "prime video", "أمازون", "امازون", "برايم"], bg: "#00a8e1", fg: "#ffffff", text: "pr" },
  { key: "disney", en: "Disney+", ar: "ديزني+", match: ["disney", "ديزني"], bg: "#113ccf", fg: "#ffffff", text: "D+" },
  { key: "osn", en: "OSN+", ar: "OSN+", match: ["osn"], bg: "#1a1a1a", fg: "#ff5fa2", text: "OSN" },
  { key: "stctv", en: "stc tv", ar: "stc tv", match: ["stc tv"], bg: "#4f008c", fg: "#ffffff", text: "stc" },
  { key: "playstation", en: "PlayStation Plus", ar: "بلايستيشن بلس", match: ["playstation", "ps plus", "بلايستيشن"], bg: "#0070d1", fg: "#ffffff", text: "PS", path: "playstation" },
  { key: "xbox", en: "Xbox Game Pass", ar: "إكس بوكس قيم باس", match: ["xbox", "game pass", "إكس بوكس", "اكس بوكس"], bg: "#107c10", fg: "#ffffff", text: "X" },
  { key: "snapchat", en: "Snapchat+", ar: "سناب شات+", match: ["snapchat", "سناب"], bg: "#fffc00", text: "S+", path: "snapchat" },
  { key: "x", en: "X Premium", ar: "إكس بريميوم", match: ["x premium", "twitter", "تويتر", "إكس بريميوم"], bg: "#111111", text: "X", path: "x" },
  { key: "duolingo", en: "Duolingo", ar: "دولينجو", match: ["duolingo", "دولينجو", "دولينقو"], bg: "#58cc02", text: "D", path: "duolingo" },
  { key: "microsoft", en: "Microsoft 365", ar: "مايكروسوفت 365", match: ["microsoft", "office 365", "مايكروسوفت"], bg: "#d83b01", fg: "#ffffff", text: "365" },
  { key: "crunchyroll", en: "Crunchyroll", ar: "كرنشي رول", match: ["crunchyroll", "كرنشي"], bg: "#ff5e00", fg: "#ffffff", text: "CR", path: "crunchyroll", hidden: true },
  { key: "notion", en: "Notion", ar: "نوشن", match: ["notion", "نوشن"], bg: "#111111", text: "N", path: "notion", hidden: true },
  { key: "github", en: "GitHub", ar: "قيت هب", match: ["github"], bg: "#181717", text: "GH", path: "github", hidden: true },
  { key: "gym", en: "Gym", ar: "النادي", match: ["gym", "fitness", "نادي", "جيم"], bg: "#ffe2d1", text: "🏋️", category: "Health" },
];

/** Common Saudi household bills. */
export const HOUSE_BILLS: Brand[] = [
  { key: "electricity", en: "Electricity", ar: "الكهرباء", match: ["electric", "كهرب"], bg: "#fff0b8", text: "⚡", category: "Bills" },
  { key: "water", en: "Water", ar: "المياه", match: ["water", "مياه", "المويه", "الموية", "الماء"], bg: "#d3ecff", text: "💧", category: "Bills" },
  { key: "internet", en: "Internet", ar: "الإنترنت", match: ["internet", "fiber", "wifi", "wi-fi", "انترنت", "إنترنت", "الإنترنت", "ألياف"], bg: "#dfe3ff", text: "🌐", category: "Bills" },
  { key: "mobile", en: "Mobile", ar: "الجوال", match: ["mobile", "phone", "sim", "جوال"], bg: "#dcf5e3", text: "📱", category: "Bills" },
  { key: "rent", en: "Rent", ar: "الإيجار", match: ["rent", "ايجار", "إيجار", "الإيجار"], bg: "#ffe0cc", text: "🏠", category: "Home", cycle: "yearly" },
  { key: "insurance", en: "Car insurance", ar: "تأمين السيارة", match: ["insurance", "تأمين", "تامين"], bg: "#e6e0ff", text: "🚗", category: "Car", cycle: "yearly" },
  { key: "school", en: "School fees", ar: "رسوم المدرسة", match: ["school", "nursery", "مدرسة", "المدرسة", "حضانة"], bg: "#ffdfe7", text: "🎒", category: "Kids", cycle: "quarterly" },
  { key: "helper", en: "House help", ar: "العاملة المنزلية", match: ["house help", "housemaid", "maid", "driver", "عاملة", "سائق"], bg: "#d9f3ef", text: "🧹", category: "Home" },
];

const ALL = [...SUBSCRIPTIONS, ...HOUSE_BILLS];
const HUES = ["#b4532a", "#2f6f8f", "#6b4fa0", "#2f7d57", "#a83e6b", "#8a6a16", "#3f5bb0", "#a23b34"];

const latin = /^[\x20-\x7e]+$/;
/** Latin words must match whole words ("rent" isn't in "current"); Arabic ones take prefixes and endings. */
function mentions(text: string, word: string) {
  if (!latin.test(word)) return text.includes(word);
  const at = text.indexOf(word);
  if (at < 0) return false;
  const before = text[at - 1];
  const after = text[at + word.length];
  // "electric" may continue ("electricity"), so only longer stems are allowed to.
  return !(before && /[a-z0-9]/.test(before)) && (word.length >= 6 || !(after && /[a-z0-9]/.test(after)));
}

export function findBrand(name: string, provider?: string | null): Brand | undefined {
  // The name says more than the company: "Mobile" from STC is a phone bill.
  for (const text of [name, provider ?? ""]) {
    const t = text.trim().toLowerCase();
    if (!t) continue;
    const hit = ALL.find((b) => b.match.some((m) => mentions(t, m)));
    if (hit) return hit;
  }
  return undefined;
}

function toMark(b: Brand): BrandMark {
  return { bg: b.bg, fg: b.fg ?? readableOn(b.bg), text: b.text, path: b.path && BRAND_PATHS[b.path] };
}

export function brandMark(name: string, provider?: string | null): BrandMark {
  const brand = findBrand(name, provider);
  if (brand) return toMark(brand);
  const clean = name.trim().replace(/^ال(?=\S{2})/, "");
  let hash = 0;
  for (const ch of clean.toLowerCase()) hash = (hash * 31 + ch.codePointAt(0)!) >>> 0;
  return { bg: HUES[hash % HUES.length], fg: "#ffffff", text: [...clean][0]?.toUpperCase() ?? "•" };
}
