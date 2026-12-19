/**
 * Common household tasks, each with a suggested repeat (in days). Users browse these in
 * the To-do tab's "Common tasks" sheet and add them as repeating to-dos.
 */

export type TaskCategoryId = "cleaning" | "kitchen" | "plants" | "laundry" | "upkeep" | "car" | "family";

export interface TaskCategory {
  id: TaskCategoryId;
  en: string;
  ar: string;
  emoji: string;
}

export interface CommonTask {
  id: string;
  category: TaskCategoryId;
  en: string;
  ar: string;
  emoji: string;
  every_days: number;
}

export const TASK_CATEGORIES: TaskCategory[] = [
  { id: "cleaning", en: "Cleaning", ar: "التنظيف", emoji: "🧹" },
  { id: "kitchen", en: "Kitchen", ar: "المطبخ", emoji: "🍽️" },
  { id: "plants", en: "Plants & pets", ar: "النباتات والحيوانات", emoji: "🪴" },
  { id: "laundry", en: "Laundry", ar: "الغسيل", emoji: "🧺" },
  { id: "upkeep", en: "Home upkeep", ar: "صيانة المنزل", emoji: "🛠️" },
  { id: "car", en: "Car", ar: "السيارة", emoji: "🚗" },
  { id: "family", en: "Family & errands", ar: "العائلة والمشاوير", emoji: "🏠" },
];

const task = (category: TaskCategoryId, id: string, emoji: string, every_days: number, en: string, ar: string): CommonTask => ({
  id,
  category,
  emoji,
  every_days,
  en,
  ar,
});

export const COMMON_TASKS: CommonTask[] = [
  // Cleaning
  task("cleaning", "trash", "🗑️", 1, "Take out the trash", "إخراج القمامة"),
  task("cleaning", "vacuum", "🧹", 7, "Vacuum the floors", "كنس الأرضيات بالمكنسة"),
  task("cleaning", "mop", "🧽", 7, "Mop the floors", "مسح الأرضيات"),
  task("cleaning", "dust", "🪶", 7, "Dust the furniture", "تنظيف الغبار عن الأثاث"),
  task("cleaning", "bathrooms", "🚽", 7, "Clean the bathrooms", "تنظيف دورات المياه"),
  task("cleaning", "mirrors", "🪞", 14, "Clean mirrors and glass", "تنظيف المرايا والزجاج"),
  task("cleaning", "windows", "🪟", 30, "Wash the windows", "غسل النوافذ"),
  task("cleaning", "majlis", "🛋️", 14, "Tidy the majlis", "ترتيب المجلس"),
  task("cleaning", "carpets", "🧶", 90, "Deep-clean the carpets", "تنظيف السجاد"),
  task("cleaning", "curtains", "🪟", 180, "Wash the curtains", "غسل الستائر"),
  task("cleaning", "mattress", "🛏️", 180, "Flip and vacuum the mattresses", "قلب المراتب وتنظيفها"),

  // Kitchen
  task("kitchen", "dishes", "🍽️", 1, "Wash the dishes", "غسل الصحون"),
  task("kitchen", "dishwasher", "🫧", 1, "Run the dishwasher", "تشغيل غسالة الصحون"),
  task("kitchen", "counters", "🧽", 1, "Wipe the kitchen counters", "مسح أسطح المطبخ"),
  task("kitchen", "fridge", "🧊", 30, "Clean the fridge", "تنظيف الثلاجة"),
  task("kitchen", "fridge-expired", "🥫", 7, "Throw out expired food", "التخلص من الأطعمة المنتهية"),
  task("kitchen", "oven", "🔥", 30, "Clean the oven and stove", "تنظيف الفرن والموقد"),
  task("kitchen", "microwave", "📦", 14, "Clean the microwave", "تنظيف المايكرويف"),
  task("kitchen", "hood-filter", "💨", 90, "Clean the cooker hood filter", "تنظيف فلتر الشفاط"),
  task("kitchen", "water-filter", "🚰", 180, "Change the water filter", "تغيير فلتر الماء"),
  task("kitchen", "water-gallons", "💧", 7, "Order drinking water", "طلب مياه الشرب"),

  // Plants & pets
  task("plants", "water-plants", "🪴", 3, "Water the plants", "سقي النباتات"),
  task("plants", "water-garden", "🌳", 2, "Water the garden", "سقي الحديقة"),
  task("plants", "fertilize", "🌱", 30, "Fertilize the plants", "تسميد النباتات"),
  task("plants", "trim", "✂️", 30, "Trim the plants", "تقليم النباتات"),
  task("plants", "feed-pet", "🐱", 1, "Feed the pets", "إطعام الحيوانات الأليفة"),
  task("plants", "litter", "🐾", 3, "Clean the litter box", "تنظيف صندوق الرمل"),
  task("plants", "vet", "🩺", 180, "Pet vet check-up", "زيارة الطبيب البيطري"),

  // Laundry
  task("laundry", "laundry", "🧺", 3, "Do the laundry", "غسل الملابس"),
  task("laundry", "ironing", "👔", 7, "Iron the clothes", "كوي الملابس"),
  task("laundry", "sheets", "🛏️", 7, "Change the bed sheets", "تغيير مفارش السرير"),
  task("laundry", "towels", "🧻", 7, "Wash the towels", "غسل المناشف"),
  task("laundry", "washer-clean", "🫧", 30, "Clean the washing machine", "تنظيف الغسالة"),

  // Home upkeep
  task("upkeep", "ac-filter", "❄️", 30, "Clean the AC filters", "تنظيف فلاتر المكيف"),
  task("upkeep", "ac-service", "🌬️", 180, "AC maintenance service", "صيانة المكيفات"),
  task("upkeep", "water-tank", "🛢️", 180, "Clean the water tank", "تنظيف خزان الماء"),
  task("upkeep", "water-heater", "♨️", 365, "Service the water heater", "صيانة السخان"),
  task("upkeep", "pest", "🐜", 90, "Pest control", "رش المبيدات"),
  task("upkeep", "smoke", "🚨", 180, "Test the smoke detectors", "فحص كاشف الدخان"),
  task("upkeep", "drains", "🚿", 30, "Clear the drains", "تنظيف المصارف"),
  task("upkeep", "bulbs", "💡", 30, "Check light bulbs", "فحص الإنارة"),
  task("upkeep", "extinguisher", "🧯", 365, "Check the fire extinguisher", "فحص طفاية الحريق"),

  // Car
  task("car", "car-wash", "🚿", 7, "Wash the car", "غسل السيارة"),
  task("car", "tyres", "🛞", 30, "Check the tyre pressure", "فحص ضغط الإطارات"),
  task("car", "oil", "🛢️", 90, "Change the car oil", "تغيير زيت السيارة"),
  task("car", "car-inside", "🚗", 14, "Clean inside the car", "تنظيف السيارة من الداخل"),

  // Family & errands
  task("family", "bills", "🧾", 30, "Pay the bills", "سداد الفواتير"),
  task("family", "groceries", "🛒", 7, "Weekly grocery shopping", "مقاضي الأسبوع"),
  task("family", "meal-plan", "🍲", 7, "Plan the week's meals", "تخطيط وجبات الأسبوع"),
  task("family", "call-parents", "📞", 7, "Call the parents", "الاتصال بالوالدين"),
  task("family", "visit-family", "👨‍👩‍👧", 7, "Visit family", "زيارة الأهل"),
  task("family", "pharmacy", "💊", 30, "Refill medicines", "صرف الأدوية"),
  task("family", "backup-phone", "📱", 30, "Back up the phones", "نسخ احتياطي للجوالات"),
];

const norm = (s: string) => s.trim().toLowerCase();

/** The common task with this title (Arabic or English), if any. */
export function matchTask(title: string): CommonTask | undefined {
  const key = norm(title);
  return COMMON_TASKS.find((c) => norm(c.en) === key || norm(c.ar) === key);
}

/** Common tasks whose name contains the text, in either language. */
export function searchTasks(text: string): CommonTask[] {
  const key = norm(text);
  if (!key) return [];
  return COMMON_TASKS.filter((c) => norm(c.en).includes(key) || c.ar.includes(text.trim()));
}
