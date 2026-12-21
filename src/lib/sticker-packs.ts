/**
 * Built-in chat stickers. They are drawn by the app (an emoji, or a short phrase with
 * an emoji), so nothing is downloaded and they look the same on both phones. A sent
 * built-in sticker is stored as "b:<id>"; the household's own stickers are stored by
 * their file path.
 */

export interface EmojiSticker {
  id: string;
  emoji: string;
}

export interface WordSticker {
  id: string;
  emoji: string;
  text: string;
  /** Text colour; fixed (not the theme) so it reads the same on every phone. */
  color: string;
  lang: "ar" | "en";
}

export const EMOJI_STICKERS: EmojiSticker[] = [
  { id: "e-heart", emoji: "❤️" },
  { id: "e-love", emoji: "🥰" },
  { id: "e-kiss", emoji: "😘" },
  { id: "e-laugh", emoji: "😂" },
  { id: "e-rofl", emoji: "🤣" },
  { id: "e-smile", emoji: "😊" },
  { id: "e-wink", emoji: "😉" },
  { id: "e-cool", emoji: "😎" },
  { id: "e-think", emoji: "🤔" },
  { id: "e-shock", emoji: "😱" },
  { id: "e-cry", emoji: "😭" },
  { id: "e-pleading", emoji: "🥺" },
  { id: "e-angry", emoji: "😤" },
  { id: "e-sleep", emoji: "😴" },
  { id: "e-hug", emoji: "🤗" },
  { id: "e-party", emoji: "🥳" },
  { id: "e-thumbs", emoji: "👍" },
  { id: "e-clap", emoji: "👏" },
  { id: "e-pray", emoji: "🤲" },
  { id: "e-muscle", emoji: "💪" },
  { id: "e-fire", emoji: "🔥" },
  { id: "e-rose", emoji: "🌹" },
  { id: "e-coffee", emoji: "☕" },
  { id: "e-cart", emoji: "🛒" },
  { id: "e-home", emoji: "🏡" },
  { id: "e-food", emoji: "🍽️" },
  { id: "e-car", emoji: "🚗" },
  { id: "e-moon", emoji: "🌙" },
];

export const WORD_STICKERS: WordSticker[] = [
  { id: "w-ar-done", emoji: "✅", text: "تم", color: "#15803d", lang: "ar" },
  { id: "w-ar-got", emoji: "🛒", text: "جبته", color: "#c2410c", lang: "ar" },
  { id: "w-ar-way", emoji: "🚗", text: "في الطريق", color: "#1d4ed8", lang: "ar" },
  { id: "w-ar-love", emoji: "❤️", text: "أحبك", color: "#be123c", lang: "ar" },
  { id: "w-ar-miss", emoji: "🥺", text: "وحشتني", color: "#9d174d", lang: "ar" },
  { id: "w-ar-thanks", emoji: "🌹", text: "شكراً", color: "#b91c1c", lang: "ar" },
  { id: "w-ar-tasty", emoji: "😋", text: "تسلم يدك", color: "#a16207", lang: "ar" },
  { id: "w-ar-hala", emoji: "👋", text: "يا هلا", color: "#0f766e", lang: "ar" },
  { id: "w-ar-morning", emoji: "☀️", text: "صباح الخير", color: "#c2410c", lang: "ar" },
  { id: "w-ar-night", emoji: "🌙", text: "تصبح على خير", color: "#4338ca", lang: "ar" },
  { id: "w-ar-inshallah", emoji: "🤲", text: "إن شاء الله", color: "#047857", lang: "ar" },
  { id: "w-ar-mashallah", emoji: "✨", text: "ما شاء الله", color: "#7e22ce", lang: "ar" },
  { id: "w-ar-hurry", emoji: "⏰", text: "بسرعة", color: "#dc2626", lang: "ar" },
  { id: "w-ar-wait", emoji: "✋", text: "لحظة", color: "#0369a1", lang: "ar" },
  { id: "w-ar-dinner", emoji: "🍽️", text: "وش العشا؟", color: "#b45309", lang: "ar" },
  { id: "w-ar-ok", emoji: "👌", text: "تمام", color: "#15803d", lang: "ar" },
  { id: "w-ar-haha", emoji: "😂", text: "هههههه", color: "#ca8a04", lang: "ar" },
  { id: "w-ar-sorry", emoji: "🙏", text: "آسف", color: "#6d28d9", lang: "ar" },
  { id: "w-ar-hala-wallah", emoji: "🤗", text: "هلا والله", color: "#0f766e", lang: "ar" },
  { id: "w-ar-abshir", emoji: "🫡", text: "أبشر", color: "#15803d", lang: "ar" },
  { id: "w-ar-ala-rasi", emoji: "👑", text: "على راسي", color: "#a16207", lang: "ar" },
  { id: "w-ar-ya-omri", emoji: "😍", text: "يا عمري", color: "#be123c", lang: "ar" },
  { id: "w-ar-hayati", emoji: "💕", text: "حياتي", color: "#db2777", lang: "ar" },
  { id: "w-ar-yaatik", emoji: "💪", text: "يعطيك العافية", color: "#047857", lang: "ar" },
  { id: "w-ar-alhamd", emoji: "🤍", text: "الحمدلله", color: "#0369a1", lang: "ar" },
  { id: "w-ar-wala-yhimk", emoji: "😌", text: "ولا يهمك", color: "#4338ca", lang: "ar" },
  { id: "w-ar-tayeb", emoji: "👍", text: "طيب", color: "#0f766e", lang: "ar" },
  { id: "w-ar-abad", emoji: "✋", text: "أبد", color: "#b45309", lang: "ar" },
  { id: "w-ar-sidg", emoji: "😳", text: "صدق؟", color: "#c2410c", lang: "ar" },
  { id: "w-ar-wallah", emoji: "🤞", text: "والله", color: "#7c3aed", lang: "ar" },
  { id: "w-ar-mayit", emoji: "🤣", text: "ميت ضحك", color: "#ca8a04", lang: "ar" },
  { id: "w-ar-yi-alla", emoji: "🏃", text: "يلا", color: "#dc2626", lang: "ar" },
  { id: "w-ar-jay", emoji: "🚶", text: "جاي", color: "#1d4ed8", lang: "ar" },
  { id: "w-ar-wasalt", emoji: "📍", text: "وصلت", color: "#15803d", lang: "ar" },
  { id: "w-ar-taakhart", emoji: "⌛", text: "تأخرت!", color: "#b91c1c", lang: "ar" },
  { id: "w-ar-jooaan", emoji: "🍔", text: "جوعان", color: "#c2410c", lang: "ar" },
  { id: "w-ar-gahwa", emoji: "☕", text: "قهوة؟", color: "#78350f", lang: "ar" },
  { id: "w-ar-nayim", emoji: "😴", text: "نايم", color: "#4338ca", lang: "ar" },
  { id: "w-ar-taaban", emoji: "🥱", text: "تعبان", color: "#6b7280", lang: "ar" },
  { id: "w-ar-zaalan", emoji: "😤", text: "زعلان", color: "#b91c1c", lang: "ar" },
  { id: "w-ar-rady", emoji: "🥹", text: "راضي؟", color: "#9d174d", lang: "ar" },
  { id: "w-ar-mabrook", emoji: "🎉", text: "مبروك", color: "#7e22ce", lang: "ar" },
  { id: "w-ar-jumaa", emoji: "🕌", text: "جمعة مباركة", color: "#047857", lang: "ar" },
  { id: "w-ar-allah-yhfthk", emoji: "🤲", text: "الله يحفظك", color: "#0f766e", lang: "ar" },
  { id: "w-ar-fadeet", emoji: "🤭", text: "فديت قلبك", color: "#db2777", lang: "ar" },
  { id: "w-ar-la-tnsa", emoji: "📝", text: "لا تنسى!", color: "#dc2626", lang: "ar" },
  { id: "w-ar-wishfeek", emoji: "🤨", text: "وش فيك؟", color: "#7c3aed", lang: "ar" },
  { id: "w-ar-tamam-alghali", emoji: "😎", text: "تم يا الغالي", color: "#15803d", lang: "ar" },
  { id: "w-en-done", emoji: "✅", text: "Done!", color: "#15803d", lang: "en" },
  { id: "w-en-way", emoji: "🚗", text: "On my way", color: "#1d4ed8", lang: "en" },
  { id: "w-en-love", emoji: "❤️", text: "Love you", color: "#be123c", lang: "en" },
  { id: "w-en-thanks", emoji: "🌹", text: "Thank you", color: "#b91c1c", lang: "en" },
  { id: "w-en-ok", emoji: "👍", text: "OK!", color: "#0f766e", lang: "en" },
  { id: "w-en-wow", emoji: "🤩", text: "Wow", color: "#7e22ce", lang: "en" },
];

const BY_ID = new Map<string, EmojiSticker | WordSticker>(
  [...EMOJI_STICKERS, ...WORD_STICKERS].map((s) => [s.id, s]),
);

export const BUILTIN_PREFIX = "b:";

export const builtinValue = (id: string) => BUILTIN_PREFIX + id;

/** The built-in sticker a stored value names, or null for the household's own stickers. */
export function builtinSticker(value: string): EmojiSticker | WordSticker | null {
  if (!value.startsWith(BUILTIN_PREFIX)) return null;
  return BY_ID.get(value.slice(BUILTIN_PREFIX.length)) ?? null;
}

export const isBuiltin = (value: string) => value.startsWith(BUILTIN_PREFIX);

export const isWordSticker = (s: EmojiSticker | WordSticker): s is WordSticker => "text" in s;

/**
 * Picks the stickers out of a WhatsApp "Export chat" zip: WhatsApp saves them as
 * .webp files (named STK-…), while photos are .jpg. Returns the matching entry names.
 */
export function stickerEntries(names: string[]): string[] {
  const files = names.filter((n) => !n.endsWith("/") && !n.split("/").pop()!.startsWith("."));
  const webp = files.filter((n) => /\.webp$/i.test(n));
  if (webp.length) return webp;
  return files.filter((n) => /\.png$/i.test(n));
}

/** Keeps the newest first, without repeats, at most `max`. */
export function pushRecent(list: string[], value: string, max = 24): string[] {
  return [value, ...list.filter((v) => v !== value)].slice(0, max);
}
