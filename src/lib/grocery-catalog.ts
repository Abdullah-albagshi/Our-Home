import { normalizeText } from "./prices/match";

/**
 * Common groceries with Arabic and English names and a typical price in SAR.
 * Prices are approximate, taken from Danube's website in December 2026 where it had the
 * item, otherwise estimated. Live store prices replace them on the compare screen.
 * `search` is the term that finds the everyday version of the item in store searches.
 */
export interface CatalogItem {
  id: string;
  en: string;
  ar: string;
  search: { ar: string; en: string };
  size: string;
  category: "dairy" | "drinks" | "bakery" | "pantry" | "meat" | "produce" | "frozen" | "snacks" | "household" | "personal" | "baby";
  price: number;
}

export const CATALOG: CatalogItem[] = [
  { id: "eggs", en: "Eggs 30 pcs", ar: "بيض 30 حبة", search: { ar: "بيض", en: "eggs" }, size: "30 pcs", category: "dairy", price: 22 },
  { id: "milk", en: "Fresh milk 2L", ar: "حليب طازج 2 لتر", search: { ar: "حليب طازج", en: "fresh milk" }, size: "2 L", category: "dairy", price: 11 },
  { id: "laban", en: "Laban 2L", ar: "لبن 2 لتر", search: { ar: "لبن", en: "laban" }, size: "2 L", category: "dairy", price: 11 },
  { id: "yogurt", en: "Yogurt 1kg", ar: "زبادي 1 كيلو", search: { ar: "زبادي", en: "yoghurt" }, size: "1 kg", category: "dairy", price: 8.5 },
  { id: "labneh", en: "Labneh", ar: "لبنة", search: { ar: "لبنة", en: "labneh" }, size: "400 g", category: "dairy", price: 13.5 },
  { id: "cheese_slices", en: "Cheese slices", ar: "جبنة شرائح", search: { ar: "جبن شرائح", en: "cheese slices" }, size: "200 g", category: "dairy", price: 14 },
  { id: "cream_cheese", en: "Cream cheese", ar: "جبنة كريمي", search: { ar: "جبن كريمي", en: "cream cheese" }, size: "500 g", category: "dairy", price: 19 },
  { id: "feta", en: "White cheese", ar: "جبنة بيضاء", search: { ar: "جبن ابيض", en: "white cheese" }, size: "500 g", category: "dairy", price: 18 },
  { id: "butter", en: "Butter", ar: "زبدة", search: { ar: "زبدة", en: "butter" }, size: "200 g", category: "dairy", price: 18 },
  { id: "cream", en: "Cooking cream", ar: "قشطة", search: { ar: "قشطة", en: "cream" }, size: "170 g", category: "dairy", price: 7.25 },
  { id: "juice", en: "Orange juice", ar: "عصير برتقال", search: { ar: "عصير برتقال", en: "orange juice" }, size: "1.75 L", category: "drinks", price: 17 },
  { id: "water", en: "Water 330ml × 40", ar: "مياه 330 مل × 40", search: { ar: "مياه", en: "water" }, size: "40 pcs", category: "drinks", price: 14 },
  { id: "bread", en: "Toast bread", ar: "خبز توست", search: { ar: "خبز توست", en: "toast bread" }, size: "600 g", category: "bakery", price: 5.5 },
  { id: "arabic_bread", en: "Arabic bread", ar: "خبز عربي", search: { ar: "خبز عربي", en: "arabic bread" }, size: "5 pcs", category: "bakery", price: 2 },
  { id: "samoli", en: "Samoli bread", ar: "خبز صامولي", search: { ar: "صامولي", en: "samoli" }, size: "6 pcs", category: "bakery", price: 2.5 },
  { id: "rice", en: "Basmati rice 5kg", ar: "رز بسمتي 5 كيلو", search: { ar: "رز بسمتي", en: "basmati rice" }, size: "5 kg", category: "pantry", price: 55 },
  { id: "sugar", en: "Sugar 2kg", ar: "سكر 2 كيلو", search: { ar: "سكر", en: "sugar" }, size: "2 kg", category: "pantry", price: 12 },
  { id: "salt", en: "Salt", ar: "ملح", search: { ar: "ملح", en: "salt" }, size: "700 g", category: "pantry", price: 3 },
  { id: "flour", en: "Flour 1kg", ar: "طحين 1 كيلو", search: { ar: "دقيق", en: "flour" }, size: "1 kg", category: "pantry", price: 8 },
  { id: "pasta", en: "Pasta", ar: "مكرونة", search: { ar: "مكرونة", en: "pasta" }, size: "400 g", category: "pantry", price: 7 },
  { id: "vermicelli", en: "Vermicelli", ar: "شعيرية", search: { ar: "شعيرية", en: "vermicelli" }, size: "400 g", category: "pantry", price: 9 },
  { id: "oil", en: "Sunflower oil 1.5L", ar: "زيت دوار الشمس 1.5 لتر", search: { ar: "زيت دوار الشمس", en: "sunflower oil" }, size: "1.5 L", category: "pantry", price: 24 },
  { id: "olive_oil", en: "Olive oil 1L", ar: "زيت زيتون 1 لتر", search: { ar: "زيت زيتون", en: "olive oil" }, size: "1 L", category: "pantry", price: 40 },
  { id: "ghee", en: "Ghee", ar: "سمن", search: { ar: "سمن", en: "ghee" }, size: "800 g", category: "pantry", price: 63 },
  { id: "tea", en: "Tea bags 100", ar: "شاي 100 كيس", search: { ar: "شاي", en: "tea bags" }, size: "100 pcs", category: "drinks", price: 20 },
  { id: "coffee", en: "Arabic coffee", ar: "قهوة عربية", search: { ar: "قهوة عربية", en: "arabic coffee" }, size: "250 g", category: "drinks", price: 30 },
  { id: "nescafe", en: "Instant coffee", ar: "قهوة سريعة التحضير", search: { ar: "نسكافيه", en: "nescafe" }, size: "200 g", category: "drinks", price: 45 },
  { id: "dates", en: "Dates 1kg", ar: "تمر 1 كيلو", search: { ar: "تمر", en: "dates" }, size: "1 kg", category: "pantry", price: 27 },
  { id: "honey", en: "Honey", ar: "عسل", search: { ar: "عسل", en: "honey" }, size: "500 g", category: "pantry", price: 44 },
  { id: "tahini", en: "Tahini", ar: "طحينة", search: { ar: "طحينة", en: "tahini" }, size: "400 g", category: "pantry", price: 27 },
  { id: "tomato_paste", en: "Tomato paste", ar: "معجون طماطم", search: { ar: "معجون طماطم", en: "tomato paste" }, size: "8 pcs", category: "pantry", price: 15 },
  { id: "tuna", en: "Tuna cans", ar: "تونة", search: { ar: "تونة", en: "tuna" }, size: "185 g", category: "pantry", price: 10 },
  { id: "foul", en: "Fava beans can", ar: "فول", search: { ar: "فول", en: "fava beans" }, size: "400 g", category: "pantry", price: 5 },
  { id: "chickpeas", en: "Chickpeas can", ar: "حمص معلب", search: { ar: "حمص", en: "chickpeas" }, size: "400 g", category: "pantry", price: 7 },
  { id: "lentils", en: "Lentils", ar: "عدس", search: { ar: "عدس", en: "lentils" }, size: "1 kg", category: "pantry", price: 10.5 },
  { id: "oats", en: "Oats", ar: "شوفان", search: { ar: "شوفان", en: "oats" }, size: "500 g", category: "pantry", price: 11 },
  { id: "cornflakes", en: "Cornflakes", ar: "كورن فليكس", search: { ar: "كورن فليكس", en: "corn flakes" }, size: "500 g", category: "pantry", price: 26.5 },
  { id: "jam", en: "Jam", ar: "مربى", search: { ar: "مربى", en: "jam" }, size: "400 g", category: "pantry", price: 16 },
  { id: "ketchup", en: "Ketchup", ar: "كاتشب", search: { ar: "كاتشب", en: "ketchup" }, size: "340 g", category: "pantry", price: 20 },
  { id: "mayo", en: "Mayonnaise", ar: "مايونيز", search: { ar: "مايونيز", en: "mayonnaise" }, size: "473 ml", category: "pantry", price: 21 },
  { id: "spices", en: "Mixed spices", ar: "بهارات مشكلة", search: { ar: "بهارات", en: "spices" }, size: "100 g", category: "pantry", price: 7.5 },
  { id: "chicken", en: "Fresh whole chicken", ar: "دجاج طازج كامل", search: { ar: "دجاج طازج", en: "fresh chicken" }, size: "1 kg", category: "meat", price: 22 },
  { id: "chicken_breast", en: "Chicken breast", ar: "صدور دجاج", search: { ar: "صدور دجاج", en: "chicken breast" }, size: "1 kg", category: "meat", price: 24 },
  { id: "frozen_chicken", en: "Frozen chicken", ar: "دجاج مجمد", search: { ar: "دجاج مجمد", en: "frozen chicken" }, size: "1 kg", category: "meat", price: 19 },
  { id: "minced_meat", en: "Minced beef", ar: "لحم مفروم", search: { ar: "لحم مفروم", en: "minced beef" }, size: "500 g", category: "meat", price: 9 },
  { id: "lamb", en: "Lamb meat", ar: "لحم غنم", search: { ar: "لحم غنم", en: "lamb" }, size: "1 kg", category: "meat", price: 95 },
  { id: "fish", en: "Fish fillet", ar: "سمك فيليه", search: { ar: "فيليه سمك", en: "fish fillet" }, size: "1 kg", category: "meat", price: 36 },
  { id: "shrimp", en: "Shrimp", ar: "روبيان", search: { ar: "روبيان", en: "shrimp" }, size: "1 kg", category: "meat", price: 59 },
  { id: "sausage", en: "Chicken sausages", ar: "نقانق دجاج", search: { ar: "نقانق", en: "sausages" }, size: "340 g", category: "meat", price: 7 },
  { id: "tomatoes", en: "Tomatoes 1kg", ar: "طماطم 1 كيلو", search: { ar: "طماطم", en: "tomato" }, size: "1 kg", category: "produce", price: 6 },
  { id: "cucumbers", en: "Cucumbers 1kg", ar: "خيار 1 كيلو", search: { ar: "خيار", en: "cucumber" }, size: "1 kg", category: "produce", price: 5 },
  { id: "onions", en: "Onions 1kg", ar: "بصل 1 كيلو", search: { ar: "بصل", en: "onion" }, size: "1 kg", category: "produce", price: 9 },
  { id: "potatoes", en: "Potatoes 1kg", ar: "بطاطس 1 كيلو", search: { ar: "بطاطس", en: "potato" }, size: "1 kg", category: "produce", price: 6 },
  { id: "garlic", en: "Garlic", ar: "ثوم", search: { ar: "ثوم", en: "garlic" }, size: "250 g", category: "produce", price: 3 },
  { id: "lemons", en: "Lemons 1kg", ar: "ليمون 1 كيلو", search: { ar: "ليمون", en: "lemon" }, size: "1 kg", category: "produce", price: 8 },
  { id: "carrots", en: "Carrots 1kg", ar: "جزر 1 كيلو", search: { ar: "جزر", en: "carrot" }, size: "1 kg", category: "produce", price: 9 },
  { id: "lettuce", en: "Lettuce", ar: "خس", search: { ar: "خس", en: "lettuce" }, size: "1 pcs", category: "produce", price: 8 },
  { id: "peppers", en: "Capsicum", ar: "فلفل رومي", search: { ar: "فلفل", en: "capsicum" }, size: "1 kg", category: "produce", price: 12 },
  { id: "eggplant", en: "Eggplant", ar: "باذنجان", search: { ar: "باذنجان", en: "eggplant" }, size: "1 kg", category: "produce", price: 7 },
  { id: "zucchini", en: "Zucchini", ar: "كوسة", search: { ar: "كوسا", en: "zucchini" }, size: "1 kg", category: "produce", price: 14 },
  { id: "parsley", en: "Parsley", ar: "بقدونس", search: { ar: "بقدونس", en: "parsley" }, size: "1 pcs", category: "produce", price: 1.5 },
  { id: "mint", en: "Mint", ar: "نعناع", search: { ar: "نعناع", en: "mint" }, size: "1 pcs", category: "produce", price: 1.5 },
  { id: "bananas", en: "Bananas 1kg", ar: "موز 1 كيلو", search: { ar: "موز", en: "banana" }, size: "1 kg", category: "produce", price: 7 },
  { id: "apples", en: "Apples 1kg", ar: "تفاح 1 كيلو", search: { ar: "تفاح", en: "apple" }, size: "1 kg", category: "produce", price: 9 },
  { id: "oranges", en: "Oranges 1kg", ar: "برتقال 1 كيلو", search: { ar: "برتقال", en: "orange" }, size: "1 kg", category: "produce", price: 8 },
  { id: "grapes", en: "Grapes 1kg", ar: "عنب 1 كيلو", search: { ar: "عنب", en: "grapes" }, size: "1 kg", category: "produce", price: 15 },
  { id: "watermelon", en: "Watermelon", ar: "حبحب", search: { ar: "بطيخ", en: "watermelon" }, size: "1 kg", category: "produce", price: 3 },
  { id: "frozen_veg", en: "Frozen mixed vegetables", ar: "خضار مشكلة مجمدة", search: { ar: "خضار مشكل", en: "mixed vegetables" }, size: "400 g", category: "frozen", price: 8 },
  { id: "fries", en: "Frozen fries", ar: "بطاطس مقلية مجمدة", search: { ar: "بطاطس مقلية", en: "french fries" }, size: "1 kg", category: "frozen", price: 14 },
  { id: "chips", en: "Potato chips", ar: "شيبس", search: { ar: "شيبس", en: "chips" }, size: "1 pcs", category: "snacks", price: 4.5 },
  { id: "biscuits", en: "Biscuits", ar: "بسكويت", search: { ar: "بسكويت", en: "biscuits" }, size: "1 pcs", category: "snacks", price: 11 },
  { id: "chocolate", en: "Chocolate", ar: "شوكولاتة", search: { ar: "شوكولاتة", en: "chocolate" }, size: "1 pcs", category: "snacks", price: 6 },
  { id: "soda", en: "Soft drinks 6 cans", ar: "مشروبات غازية 6 علب", search: { ar: "بيبسي", en: "pepsi" }, size: "6 pcs", category: "drinks", price: 15 },
  { id: "tissues", en: "Facial tissues", ar: "مناديل", search: { ar: "مناديل", en: "tissues" }, size: "5 pcs", category: "household", price: 25 },
  { id: "toilet_paper", en: "Toilet paper", ar: "ورق تواليت", search: { ar: "مناديل حمام", en: "toilet paper" }, size: "20 pcs", category: "household", price: 37.5 },
  { id: "kitchen_towels", en: "Kitchen towels", ar: "مناديل مطبخ", search: { ar: "مناديل مطبخ", en: "kitchen towel" }, size: "6 pcs", category: "household", price: 27 },
  { id: "dish_soap", en: "Dish soap", ar: "سائل غسيل الصحون", search: { ar: "سائل جلي", en: "dishwashing liquid" }, size: "1 L", category: "household", price: 15 },
  { id: "laundry", en: "Laundry detergent", ar: "مسحوق غسيل", search: { ar: "مسحوق غسيل", en: "detergent" }, size: "3 kg", category: "household", price: 45 },
  { id: "softener", en: "Fabric softener", ar: "منعم ملابس", search: { ar: "منعم", en: "fabric softener" }, size: "3 L", category: "household", price: 30 },
  { id: "bleach", en: "Bleach", ar: "كلوركس", search: { ar: "كلوركس", en: "bleach" }, size: "1.8 L", category: "household", price: 17 },
  { id: "garbage_bags", en: "Garbage bags", ar: "أكياس نفايات", search: { ar: "اكياس نفايات", en: "garbage bags" }, size: "1 pcs", category: "household", price: 11 },
  { id: "foil", en: "Aluminium foil", ar: "ورق ألمنيوم", search: { ar: "ورق المنيوم", en: "aluminium foil" }, size: "1 pcs", category: "household", price: 15 },
  { id: "shampoo", en: "Shampoo", ar: "شامبو", search: { ar: "شامبو", en: "shampoo" }, size: "400 ml", category: "personal", price: 25 },
  { id: "soap", en: "Hand soap", ar: "صابون", search: { ar: "صابون", en: "soap" }, size: "500 ml", category: "personal", price: 9 },
  { id: "toothpaste", en: "Toothpaste", ar: "معجون أسنان", search: { ar: "معجون اسنان", en: "toothpaste" }, size: "100 ml", category: "personal", price: 12 },
  { id: "diapers", en: "Diapers", ar: "حفاضات", search: { ar: "حفاضات", en: "diapers" }, size: "1 pcs", category: "baby", price: 60 },
];

/** Normalised text with the Arabic article dropped from each word ("البيض" → "بيض"). */
const norm = (s: string) =>
  normalizeText(s)
    .split(" ")
    .map((w) => (w.startsWith("ال") && w.length > 4 ? w.slice(2) : w))
    .join(" ");

const index = CATALOG.map((item) => ({
  item,
  keys: [item.en, item.ar, item.search.ar, item.search.en].map(norm),
}));

/** Catalog items whose name starts with or contains what the user typed, best first. */
export function suggestCatalog(text: string, limit = 6): CatalogItem[] {
  const q = norm(text);
  if (q.length < 2) return [];
  return index
    .map(({ item, keys }) => {
      const rank = keys.some((k) => k.startsWith(q)) ? 0 : keys.some((k) => k.split(" ").some((w) => w.startsWith(q))) ? 1 : keys.some((k) => k.includes(q)) ? 2 : 3;
      return { item, rank };
    })
    .filter((x) => x.rank < 3)
    .sort((a, b) => a.rank - b.rank)
    .slice(0, limit)
    .map((x) => x.item);
}

/** The catalog item a list entry refers to, if its name matches one closely. */
export function matchCatalog(name: string): CatalogItem | undefined {
  const q = norm(name).replace(/\s*[x×]\s*\d+$/, "");
  return (
    index.find(({ keys }) => keys.includes(q))?.item ??
    index.find(({ keys }) => keys.some((k) => q.startsWith(k) || k.startsWith(q)))?.item
  );
}

/** The search term to send to stores for a list entry. */
export function searchTermFor(name: string, lang: "ar" | "en"): string {
  const item = matchCatalog(name);
  if (item) return item.search[lang];
  return name;
}
