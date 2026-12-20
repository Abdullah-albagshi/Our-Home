import { normalizeText } from "./prices/match";

/**
 * Common groceries in Saudi homes, with Arabic and English names and a typical price in SAR.
 * Prices are approximate (Danube's website, Dec 2026, where it had the item, otherwise
 * estimated). Live store prices replace them on the compare screen.
 *
 * Each row: id|English|Arabic|category|usual size|price|Arabic search|English search|aliases|exclude
 * - search: what to type into store searches to find the everyday version
 * - aliases: other words people use for it (ماي, موية → water)
 * - exclude: words that mark a different product in store results (eggs: chocolate, Kinder…)
 */
export const CATEGORIES = [
  { id: "vegetables", en: "Vegetables", ar: "خضار", emoji: "🥬" },
  { id: "fruits", en: "Fruits & dates", ar: "فواكه وتمور", emoji: "🍎" },
  { id: "dairy", en: "Milk, eggs & laban", ar: "حليب وبيض وألبان", emoji: "🥛" },
  { id: "cheese", en: "Cheese", ar: "أجبان", emoji: "🧀" },
  { id: "bakery", en: "Bread", ar: "خبز ومخبوزات", emoji: "🍞" },
  { id: "pantry", en: "Rice, pasta & oils", ar: "أرز ومكرونة وزيوت", emoji: "🍚" },
  { id: "canned", en: "Canned & legumes", ar: "معلبات وبقوليات", emoji: "🥫" },
  { id: "spices", en: "Spices", ar: "بهارات", emoji: "🌶️" },
  { id: "meat", en: "Meat, chicken & fish", ar: "لحوم ودجاج وأسماك", emoji: "🍗" },
  { id: "frozen", en: "Frozen", ar: "مجمدات", emoji: "🧊" },
  { id: "drinks", en: "Water & drinks", ar: "مياه ومشروبات", emoji: "🥤" },
  { id: "coffee_tea", en: "Coffee & tea", ar: "قهوة وشاي", emoji: "☕" },
  { id: "baking", en: "Baking & sweets", ar: "مستلزمات الحلويات", emoji: "🧁" },
  { id: "snacks", en: "Snacks", ar: "سناكات", emoji: "🍿" },
  { id: "candy", en: "Chocolate & candy", ar: "شوكولاتة وحلويات", emoji: "🍫" },
  { id: "household", en: "Cleaning", ar: "منظفات", emoji: "🧽" },
  { id: "plastic", en: "Plastic & foil", ar: "بلاستيك وألمنيوم", emoji: "🛍️" },
  { id: "personal", en: "Personal care", ar: "عناية شخصية", emoji: "🧴" },
  { id: "baby", en: "Baby", ar: "أطفال", emoji: "🍼" },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]["id"];

export interface CatalogItem {
  id: string;
  en: string;
  ar: string;
  category: CategoryId;
  size: string;
  price: number;
  search: { ar: string; en: string };
  aliases: string[];
  exclude: string[];
}

const ROWS: string[] = [
  "tomatoes|Tomatoes|طماطم|vegetables|1 kg|6|طماطم|tomato|بندوره;طماط|معجون;صلصة;كاتشب;شيبس;رقائق;عصير;مجفف",
  "cucumbers|Cucumbers|خيار|vegetables|1 kg|5|خيار|cucumber||مخلل;صابون;مزيل",
  "onions|Onions|بصل|vegetables|1 kg|5|بصل|onion||بودرة;صلصة;شيبس;رقائق;مقرمش",
  "red_onions|Red onions|بصل أحمر|vegetables|1 kg|7|بصل احمر|red onion||بودرة",
  "potatoes|Potatoes|بطاطس|vegetables|1 kg|6|بطاطس|potato|بطاطا;بطاط|مقلية;شيبس;رقائق;مجمدة;مهروسة",
  "sweet_potatoes|Sweet potatoes|بطاطا حلوة|vegetables|1 kg|12|بطاطا حلوة|sweet potato||شيبس",
  "garlic|Garlic|ثوم|vegetables|250 g|3|ثوم|garlic||بودرة;مايونيز;صلصة;خبز;نكهة",
  "ginger|Ginger|زنجبيل|vegetables|250 g|5|زنجبيل|ginger||شاي;بسكويت;مطحون;شراب",
  "lemons|Lemons|ليمون|vegetables|1 kg|8|ليمون|lemon|لومي|منظف;ديتول;عصير;مشروب;نكهة;صابون;اكياس",
  "carrots|Carrots|جزر|vegetables|1 kg|6|جزر|carrot||بازلاء;بازيلا;سلطة;عصير",
  "lettuce|Lettuce|خس|vegetables|1 pcs|5|خس|lettuce||",
  "cabbage|Cabbage|ملفوف|vegetables|1 kg|6|ملفوف|cabbage|كرنب|",
  "cauliflower|Cauliflower|زهرة|vegetables|1 kg|9|قرنبيط|cauliflower|قرنبيط;زهره|",
  "broccoli|Broccoli|بروكلي|vegetables|500 g|12|بروكلي|broccoli||",
  "capsicum|Capsicum|فلفل رومي|vegetables|1 kg|12|فلفل رومي|capsicum|فلفل بارد|شيبس;رقائق;صلصة",
  "chili|Green chili|فلفل حار أخضر|vegetables|250 g|4|فلفل حار|green chili|شطة خضراء|شيبس;رقائق;صلصة;صوص",
  "eggplant|Eggplant|باذنجان|vegetables|1 kg|6|باذنجان|eggplant|بدنجان|",
  "zucchini|Zucchini|كوسة|vegetables|1 kg|9|كوسا|zucchini|كوسا|",
  "okra|Okra|بامية|vegetables|500 g|12|بامية|okra||",
  "green_beans|Green beans|فاصوليا خضراء|vegetables|500 g|10|فاصوليا خضراء|green beans||",
  "peas_fresh|Peas|بازلاء|vegetables|400 g|8|بازلاء|peas|بازيلا|",
  "corn|Sweet corn|ذرة|vegetables|1 pcs|4|ذرة|sweet corn||فشار;رقائق;شيبس;نشا;دقيق",
  "mushrooms|Mushrooms|فطر|vegetables|250 g|9|فطر|mushroom|مشروم|صلصة;شوربة",
  "spinach|Spinach|سبانخ|vegetables|1 pcs|4|سبانخ|spinach||",
  "parsley|Parsley|بقدونس|vegetables|1 pcs|1.5|بقدونس|parsley||رقائق;مجفف",
  "coriander|Coriander|كزبرة|vegetables|1 pcs|1.5|كزبرة|coriander||مطحون;حب",
  "mint|Mint|نعناع|vegetables|1 pcs|1.5|نعناع|mint|نعناع|شاي;غسول;علكة;حلوى;مشروب",
  "dill|Dill|شبت|vegetables|1 pcs|1.5|شبت|dill||مخلل",
  "arugula|Arugula|جرجير|vegetables|1 pcs|2|جرجير|rocket||",
  "radish|Radish|فجل|vegetables|1 pcs|2|فجل|radish||",
  "beetroot|Beetroot|شمندر|vegetables|1 kg|6|شمندر|beetroot|بنجر|",
  "pumpkin|Pumpkin|قرع|vegetables|1 kg|6|قرع|pumpkin|يقطين|",
  "avocado|Avocado|أفوكادو|vegetables|1 kg|25|افوكادو|avocado||",
  "bananas|Bananas|موز|fruits|1 kg|7|موز|banana||موزاريلا;شيبس;رقائق;حليب;نكهة;كيك",
  "apples|Apples|تفاح|fruits|1 kg|9|تفاح|apple||عصير;خل;مربى;شراب;نكهة;معطر;شذى",
  "oranges|Oranges|برتقال|fruits|1 kg|7|برتقال|orange||عصير;مربى;تانج;شراب;منظف;نكهة",
  "mandarins|Mandarins|يوسفي|fruits|1 kg|10|يوسفي|mandarin|يوسف افندي|",
  "grapes|Grapes|عنب|fruits|1 kg|15|عنب|grapes||ورق;عصير;رز;أرز;ارز;شراب;مربى",
  "watermelon|Watermelon|حبحب|fruits|1 kg|3|حبحب|watermelon|بطيخ|حلوى;علكة;صابون;نكهة",
  "melon|Melon|شمام|fruits|1 kg|6|شمام|melon|بطيخ اصفر|",
  "strawberries|Strawberries|فراولة|fruits|250 g|10|فراولة|strawberry||مربى;حليب;زبادي;نكهة;عصير;شراب;بسكويت",
  "mango|Mango|مانجو|fruits|1 kg|15|مانجو|mango|منقا|عصير;نكتار;شراب;نكهة",
  "pomegranate|Pomegranate|رمان|fruits|1 kg|12|رمان|pomegranate||دبس;عصير;نكهة",
  "kiwi|Kiwi|كيوي|fruits|500 g|9|كيوي|kiwi||",
  "pears|Pears|كمثرى|fruits|1 kg|12|كمثرى|pear|اجاص|",
  "peaches|Peaches|خوخ|fruits|1 kg|14|خوخ|peach||معلب;عصير",
  "pineapple|Pineapple|أناناس|fruits|1 pcs|12|اناناس|pineapple||عصير;معلب;نكهة",
  "dates|Dates|تمر|fruits|1 kg|27|تمر|dates|تمور|معمول;كوكيز;بسكويت;كعك;دبس",
  "dates_sukkari|Sukkari dates|تمر سكري|fruits|1 kg|30|تمر سكري|sukkari dates|سكري|",
  "ajwa|Ajwa dates|تمر عجوة|fruits|1 kg|60|عجوة|ajwa dates||",
  "figs|Figs|تين|fruits|500 g|15|تين|figs||مربى",
  "eggs|Eggs|بيض|dairy|30 pcs|22|بيض|eggs|بيضة;بيضات|كيندر;شوكل;شكول;شوكولا;جم;غرام;مكرونة;معكرونة;نودلز;بسكويت;كيك;وجوه;مفاجأة;حلوى;جوي",
  "milk|Fresh milk|حليب طازج|dairy|2 L|11|حليب طازج|fresh milk|حليب;لبن حليب|شوكل;شكول;شوكولا;بسكويت;ويفر;نكهة;بودرة;مجفف;كاكاو;فراول;موز;مانجو;قهوة;لاتيه",
  "almarai_milk|Almarai fresh milk|حليب المراعي|dairy|2 L|11|المراعي حليب طازج|almarai fresh milk|المراعي|نكهة;شوكولاتة",
  "nadec_milk|Nadec fresh milk|حليب نادك|dairy|1.75 L|11|نادك حليب طازج|nadec fresh milk|نادك|نكهة;شوكولاتة",
  "alsafi_milk|Al Safi fresh milk|حليب الصافي|dairy|2 L|11|الصافي حليب|al safi milk|الصافي|نكهة",
  "long_life_milk|Long-life milk|حليب طويل الأجل|dairy|1 L|6|حليب طويل الاجل|long life milk|حليب معقم|نكهة",
  "powder_milk|Milk powder|حليب بودرة|dairy|900 g|35|حليب بودرة|milk powder|نيدو;حليب مجفف|",
  "evaporated_milk|Evaporated milk|حليب مبخر|dairy|170 g|3|حليب مبخر|evaporated milk|حليب ابو قوس|",
  "condensed_milk|Condensed milk|حليب مكثف محلى|dairy|397 g|7|حليب مكثف|condensed milk||",
  "laban|Laban|لبن|dairy|2 L|11|لبن|laban|لبن رايب|لبنة;لبناني;بسكويت;ويفر",
  "almarai_laban|Almarai laban|لبن المراعي|dairy|2 L|11|المراعي لبن|almarai laban||",
  "yogurt|Yogurt|زبادي|dairy|1 kg|8.5|زبادي|yoghurt|روب;لبن زبادي|",
  "nada_yogurt|Nada yogurt|زبادي ندى|dairy|1 kg|8.5|ندى زبادي|nada yoghurt|ندى|",
  "greek_yogurt|Greek yogurt|زبادي يوناني|dairy|500 g|12|زبادي يوناني|greek yoghurt||",
  "labneh|Labneh|لبنة|dairy|400 g|13.5|لبنة|labneh||",
  "butter|Butter|زبدة|dairy|200 g|18|زبدة|butter||فول سوداني;فشار;نكهة;بسكويت;كيك",
  "ghee|Ghee|سمن|dairy|800 g|60|سمن|ghee|سمن بلدي|",
  "vegetable_ghee|Vegetable ghee|سمن نباتي|dairy|1 kg|20|سمن نباتي|vegetable ghee||",
  "cream|Cooking cream|كريمة طبخ|dairy|500 ml|12|كريمة طبخ|cooking cream||شوكولاتة;بسكويت;ويفر",
  "qishta|Qishta|قشطة|dairy|170 g|7|قشطة|qishta|قيمر|جبنة",
  "whipping_cream|Whipping cream|كريمة خفق|dairy|500 ml|15|كريمة خفق|whipping cream||",
  "cheese_slices|Cheese slices|جبنة شرائح|cheese|200 g|14|جبن شرائح|cheese slices|جبن شرائح|",
  "cheddar|Cheddar cheese|جبنة شيدر|cheese|200 g|14|جبن شيدر|cheddar cheese|شيدر|شيبس;رقائق;نكهة;بسكويت",
  "mozzarella|Mozzarella|جبنة موزاريلا|cheese|200 g|14|موزاريلا|mozzarella|موتزاريلا|",
  "halloumi|Halloumi|جبنة حلومي|cheese|250 g|15|حلوم|halloumi|حلومي;حلوم|",
  "feta|White feta cheese|جبنة فيتا بيضاء|cheese|500 g|18|جبن فيتا|feta cheese|جبنة بيضاء;فيتا|",
  "akkawi|Akkawi cheese|جبنة عكاوي|cheese|400 g|18|عكاوي|akkawi||",
  "cream_cheese|Cream cheese spread|جبنة كريمي|cheese|500 g|19|جبن كريمي|cream cheese|جبنة قابلة للدهن|",
  "kiri|Kiri cheese|جبنة كيري|cheese|12 pcs|16|كيري|kiri||",
  "puck|Puck cream cheese jar|جبنة بوك|cheese|500 g|20|بوك جبنة|puck cream cheese|بوك|قشطة",
  "triangles|Cheese triangles|جبنة مثلثات|cheese|16 pcs|12|جبنة مثلثات|cheese triangles|البقرة الضاحكة;مثلثات|",
  "parmesan|Parmesan|جبنة بارميزان|cheese|200 g|25|بارميزان|parmesan||",
  "bread|Toast bread|خبز توست|bakery|600 g|5.5|خبز توست|toast bread|توست|",
  "arabic_bread|Arabic bread|خبز عربي|bakery|5 pcs|2|خبز عربي|arabic bread|خبز لبناني;خبز بر|",
  "samoli|Samoli bread|خبز صامولي|bakery|6 pcs|2.5|صامولي|samoli|صامولي|",
  "tamees|Tamees bread|خبز تميس|bakery|1 pcs|2|تميس|tamees||",
  "burger_buns|Burger buns|خبز برجر|bakery|6 pcs|6|خبز برجر|burger buns||",
  "croissant|Croissants|كرواسون|bakery|6 pcs|12|كرواسون|croissant||",
  "tortilla|Tortilla wraps|خبز تورتيلا|bakery|8 pcs|10|تورتيلا|tortilla||شيبس;رقائق",
  "rice|Basmati rice|رز بسمتي|pantry|5 kg|55|رز بسمتي|basmati rice|أرز;ارز;رز|كيك;رقائق;حليب;نشا;دقيق",
  "aldoha_rice|Al Doha rice|رز الضحى|pantry|5 kg|55|الضحى ارز|al doha rice|الضحى|",
  "egyptian_rice|Egyptian rice|رز مصري|pantry|5 kg|30|ارز مصري|egyptian rice|رز قصير;رز مصري|",
  "sugar|Sugar|سكر|pantry|2 kg|12|سكر ناعم|sugar|سكر|بدون سكر;خالي;تمر;مشروب;حبوب;علكة",
  "brown_sugar|Brown sugar|سكر بني|pantry|1 kg|10|سكر بني|brown sugar||",
  "salt|Salt|ملح|pantry|700 g|3|ملح طعام|table salt|ملح|شيبس;رقائق;غسالة;صحون;غسيل;بالملح",
  "flour|Flour|طحين|pantry|1 kg|8|دقيق|flour|دقيق;طحين|منظف;سيريلاك;كريم",
  "wheat_flour|Whole wheat flour|طحين بر|pantry|1 kg|8|دقيق بر|whole wheat flour|بر|",
  "semolina|Semolina|سميد|pantry|1 kg|8|سميد|semolina||",
  "oats|Oats|شوفان|pantry|500 g|11|شوفان|oats||بسكويت;حليب;خبز",
  "cornflakes|Cornflakes|كورن فليكس|pantry|500 g|26.5|كورن فليكس|corn flakes||شوكولاتة",
  "cereal|Breakfast cereal|حبوب إفطار|pantry|375 g|20|حبوب الافطار|cereal||",
  "pasta|Pasta|معكرونة|pantry|400 g|6|مكرونة|pasta|معكرونة;باستا;مكرونة|صلصة;صوص",
  "macaroni|Macaroni|مكرونة قصيرة|pantry|400 g|5|مكرونة|macaroni|مقرونة;مكرونة قلم|صلصة;صوص",
  "spaghetti|Spaghetti|سباغيتي|pantry|450 g|7|اسباغيتي|spaghetti|اسباجيتي;سباجيتي|صلصة;صوص",
  "vermicelli|Vermicelli|شعيرية|pantry|400 g|9|شعيرية|vermicelli||اندومي;سريعة;شوربة;ماجي",
  "noodles|Instant noodles|إندومي|pantry|5 pcs|8|اندومي|instant noodles|اندومي;نودلز|",
  "oil|Sunflower oil|زيت دوار الشمس|pantry|1.5 L|24|زيت دوار الشمس|sunflower oil|زيت|تونة;تونا;سردين",
  "corn_oil|Corn oil|زيت ذرة|pantry|1.5 L|26|زيت ذرة|corn oil||",
  "olive_oil|Olive oil|زيت زيتون|pantry|1 L|40|زيت زيتون|olive oil||تونة;تونا;زيتون اسود;زيتون اخضر;صابون",
  "olives|Olives|زيتون|pantry|400 g|10|زيتون|olives||زيت",
  "honey|Honey|عسل|pantry|500 g|44|عسل|honey||نكهة;بسكويت;حبوب",
  "tahini|Tahini|طحينة|pantry|400 g|27|طحينة|tahini|طحينه|حمص;فول",
  "jam|Jam|مربى|pantry|400 g|16|مربى|jam||",
  "peanut_butter|Peanut butter|زبدة فول سوداني|pantry|340 g|12|زبدة فول سوداني|peanut butter||",
  "nutella|Chocolate spread|نوتيلا|pantry|350 g|20|نوتيلا|nutella|شوكولاتة للدهن|",
  "date_syrup|Date syrup|دبس تمر|pantry|400 g|10|دبس|date syrup|دبس|",
  "vinegar|Vinegar|خل|pantry|1 L|5|خل|vinegar||شيبس;رقائق",
  "ketchup|Ketchup|كاتشب|pantry|340 g|8|كاتشب|ketchup|كتشب|شيبس;رقائق;نكهة",
  "mayo|Mayonnaise|مايونيز|pantry|473 ml|21|مايونيز|mayonnaise|مايونيز|",
  "mustard|Mustard|خردل|pantry|250 g|7|خردل|mustard||",
  "hot_sauce|Hot sauce|صلصة حارة|pantry|150 ml|6|صلصة حارة|hot sauce|شطة|شيبس;رقائق",
  "soy_sauce|Soy sauce|صلصة الصويا|pantry|250 ml|8|صويا|soy sauce||",
  "pasta_sauce|Pasta sauce|صلصة معكرونة|pantry|400 g|14|صلصة مكرونة|pasta sauce||",
  "tomato_paste|Tomato paste|معجون طماطم|canned|8 pcs|15|معجون طماطم|tomato paste|صلصة طماطم|كاتشب",
  "tuna|Tuna|تونة|canned|185 g|10|تونة|tuna|تونا|سلطة",
  "goody_tuna|Goody tuna|تونة قودي|canned|185 g|10|قودي تونة|goody tuna||",
  "sardines|Sardines|سردين|canned|125 g|5|سردين|sardines||",
  "foul|Fava beans|فول مدمس|canned|400 g|5|فول مدمس|fava beans|فول|سوداني",
  "chickpeas|Chickpeas|حمص حب|canned|400 g|7|حمص حب|chickpeas|حمص|طحينة;سمسم",
  "hummus|Hummus with tahini|حمص بالطحينة|canned|380 g|5.5|حمص بالطحينة|hummus||",
  "beans|Baked beans|فاصوليا مطبوخة|canned|400 g|7|فاصوليا|baked beans||خضراء",
  "kidney_beans|Red kidney beans|فاصوليا حمراء|canned|400 g|7|فاصوليا حمراء|kidney beans||",
  "sweet_corn_can|Sweet corn can|ذرة معلبة|canned|340 g|7|ذرة حلوة|sweet corn can||",
  "mushroom_can|Mushrooms can|فطر معلب|canned|400 g|9|فطر|canned mushrooms||",
  "peas_carrots|Peas and carrots|بازلاء وجزر|canned|400 g|8|بازلاء وجزر|peas and carrots||",
  "pickles|Pickles|مخلل|canned|660 g|12|مخلل|pickles||",
  "lentils|Lentils|عدس|canned|1 kg|10.5|عدس|lentils||شوربة",
  "bulgur|Bulgur|برغل|canned|1 kg|9|برغل|bulgur||",
  "freekeh|Freekeh|فريكة|canned|1 kg|15|فريكة|freekeh||",
  "jareesh|Jareesh|جريش|canned|1 kg|12|جريش|jareesh||",
  "coconut_milk|Coconut milk|حليب جوز الهند|canned|400 ml|8|حليب جوز الهند|coconut milk||",
  "spices|Mixed spices|بهارات مشكلة|spices|100 g|7.5|بهارات مشكلة|mixed spices|بهارات|",
  "kabsa_spice|Kabsa spice|بهارات كبسة|spices|100 g|8|بهارات كبسة|kabsa spice|كبسة|",
  "black_pepper|Black pepper|فلفل أسود|spices|100 g|15|فلفل اسود|black pepper||شيبس;رقائق",
  "cumin|Cumin|كمون|spices|100 g|8|كمون|cumin||",
  "turmeric|Turmeric|كركم|spices|100 g|6|كركم|turmeric||",
  "cardamom|Cardamom|هيل|spices|100 g|25|هيل|cardamom|حبهان|قهوة",
  "saffron|Saffron|زعفران|spices|1 g|25|زعفران|saffron||قهوة",
  "cinnamon|Cinnamon|قرفة|spices|100 g|8|قرفة|cinnamon|دارسين|بسكويت;معطر",
  "cloves|Cloves|قرنفل|spices|50 g|8|قرنفل|cloves|مسمار|قهوة",
  "dried_lemon|Dried lemon|لومي|spices|100 g|6|ليمون ناشف|dried lemon|لومي|",
  "bay_leaves|Bay leaves|ورق غار|spices|20 g|5|ورق غار|bay leaves|ورق لورا|",
  "paprika|Paprika|بابريكا|spices|100 g|8|بابريكا|paprika|فلفل احمر|شيبس;رقائق",
  "chili_powder|Chili powder|شطة مطحونة|spices|100 g|7|فلفل حار مطحون|chili powder||",
  "garlic_powder|Garlic powder|ثوم بودرة|spices|100 g|7|ثوم بودرة|garlic powder||",
  "maggi|Chicken stock cubes|مرقة دجاج|spices|24 pcs|10|مرقة دجاج|chicken stock|ماجي;مكعبات مرق|شوربة",
  "zaatar|Zaatar|زعتر|spices|250 g|12|زعتر|zaatar|زعتر|",
  "sesame|Sesame|سمسم|spices|200 g|7|سمسم|sesame||خبز;بسكويت;طحينة",
  "chicken|Fresh whole chicken|دجاج طازج كامل|meat|1 kg|22|دجاج طازج|fresh chicken|دجاج;فراخ|قلوب;كبدة;قوانص;نقانق;برجر;بهارات;مرقة;شوربة;اندومي;نكهة;كرات",
  "alyoum_chicken|Alyoum chicken|دجاج اليوم|meat|1 kg|22|اليوم دجاج|alyoum chicken|اليوم|",
  "alwatania_chicken|Al Watania chicken|دجاج الوطنية|meat|1 kg|22|الوطنية دجاج|al watania chicken||بيض",
  "chicken_breast|Chicken breast|صدور دجاج|meat|1 kg|30|صدور دجاج|chicken breast|صدر دجاج;فيليه دجاج|",
  "chicken_thighs|Chicken thighs|أفخاذ دجاج|meat|1 kg|22|افخاذ دجاج|chicken thighs|افخاذ|",
  "chicken_wings|Chicken wings|أجنحة دجاج|meat|1 kg|22|اجنحة دجاج|chicken wings|جوانح|",
  "frozen_chicken|Frozen chicken|دجاج مجمد|meat|1 kg|17|دجاج مجمد|frozen chicken|ساديا|نقانق;كرات;برجر;مفروم",
  "chicken_liver|Chicken liver|كبدة دجاج|meat|450 g|8|كبدة دجاج|chicken liver||",
  "minced_meat|Minced beef|لحم مفروم|meat|500 g|14|لحم مفروم|minced beef|مفروم|سمبوسة;لازانيا;توابل",
  "lamb|Lamb meat|لحم غنم|meat|1 kg|90|لحم غنم|lamb|لحم نعيمي;لحم حري|مفروم;سمبوسة",
  "beef|Beef|لحم بقري|meat|1 kg|60|لحم بقر|beef||مفروم;نقانق;برجر;سمبوسة",
  "veal|Veal|لحم عجل|meat|1 kg|65|لحم عجل|veal||",
  "camel|Camel meat|لحم حاشي|meat|1 kg|60|لحم حاشي|camel meat|حاشي;بعير|",
  "burger_patties|Burger patties|برجر|meat|8 pcs|20|برجر|burger patties||خبز",
  "sausage|Sausages|نقانق|meat|340 g|7|نقانق|sausages|سجق|",
  "mortadella|Mortadella|مرتديلا|meat|250 g|8|مرتديلا|mortadella|لانشون|",
  "turkey_slices|Turkey slices|شرائح ديك رومي|meat|250 g|14|ديك رومي|turkey slices||",
  "fish|Fish fillet|سمك فيليه|meat|1 kg|36|فيليه سمك|fish fillet|سمك|بقسماط;زينجر",
  "hamour|Hamour fish|سمك هامور|meat|1 kg|90|هامور|hamour||",
  "salmon|Salmon|سلمون|meat|500 g|80|سالمون|salmon|سلمون|",
  "shrimp|Shrimp|روبيان|meat|1 kg|59|روبيان|shrimp|جمبري|بقسماط;مغلف",
  "frozen_veg|Frozen mixed vegetables|خضار مشكلة مجمدة|frozen|400 g|8|خضار مشكل مجمد|frozen mixed vegetables|خضار مشكل|مخلل",
  "frozen_peas|Frozen peas|بازلاء مجمدة|frozen|400 g|7|بازلاء مجمدة|frozen peas||جزر",
  "fries|Frozen fries|بطاطس مقلية مجمدة|frozen|2.5 kg|28|بطاطس مقلية|french fries|بطاطس مجمدة|",
  "samosa|Samosa pastry|رقائق سمبوسة|frozen|500 g|8|سمبوسة|samosa pastry|سمبوسك|",
  "puff_pastry|Puff pastry|عجينة بف باستري|frozen|800 g|12|بف باستري|puff pastry||",
  "frozen_pizza|Frozen pizza|بيتزا مجمدة|frozen|1 pcs|18|بيتزا|frozen pizza||صلصة",
  "nuggets|Chicken nuggets|ناجتس دجاج|frozen|750 g|25|ناجتس|chicken nuggets||",
  "ice_cream|Ice cream|آيس كريم|frozen|1 L|15|ايس كريم|ice cream|ايسكريم;بوظة|",
  "water|Water 330ml × 40|مياه 330 مل × 40|drinks|40 pcs|14|مياه شرب|drinking water|ماي;ماء;موية;مويه;مياه|مايونيز;معدنية فوارة;غازية;ورد;زهر;تونة;تونا;مزيل;منظف",
  "water_big|Water 1.5L × 6|مياه 1.5 لتر × 6|drinks|6 pcs|6|مياه شرب 1.5|drinking water 1.5L|ماي كبير;موية كبير|مايونيز",
  "alrayan_water|Al Rayan water|مياه الريان|drinks|40 pcs|13|الريان مياه|al rayan water|الريان|",
  "nova_water|Nova water|مياه نوفا|drinks|40 pcs|14|نوفا مياه|nova water|نوفا|",
  "berain_water|Berain water|مياه بيرين|drinks|40 pcs|15|بيرين مياه|berain water|بيرين|",
  "water_gallon|Water gallon|جالون مياه|drinks|1 pcs|6|مياه 5 لتر|water 5 liter|جالون|",
  "juice|Orange juice|عصير برتقال|drinks|1.75 L|12|عصير برتقال|orange juice|عصير|",
  "almarai_juice|Almarai juice|عصير المراعي|drinks|1.4 L|9|المراعي عصير|almarai juice||",
  "mango_juice|Mango juice|عصير مانجو|drinks|1 L|7|عصير مانجو|mango juice||",
  "pepsi|Pepsi cans × 6|بيبسي 6 علب|drinks|6 pcs|15|بيبسي|pepsi||شيبس",
  "coca_cola|Coca-Cola cans × 6|كوكاكولا 6 علب|drinks|6 pcs|15|كوكاكولا|coca cola|كولا;كوكا|",
  "seven_up|7Up cans × 6|سفن أب 6 علب|drinks|6 pcs|15|سفن اب|7up|سفن|",
  "sprite|Sprite cans × 6|سبرايت 6 علب|drinks|6 pcs|15|سبرايت|sprite||",
  "mirinda|Mirinda cans × 6|ميرندا 6 علب|drinks|6 pcs|15|ميرندا|mirinda||",
  "diet_soda|Diet soda × 6|مشروب غازي دايت|drinks|6 pcs|15|دايت|diet soda|زيرو|",
  "energy_drink|Energy drink|مشروب طاقة|drinks|250 ml|8|مشروب طاقة|energy drink|ريد بول|",
  "vimto|Vimto|فيمتو|drinks|710 ml|12|فيمتو|vimto||",
  "tang|Tang drink powder|تانج|drinks|750 g|25|تانج|tang||",
  "sparkling_water|Sparkling water|مياه غازية|drinks|6 pcs|15|مياه غازية|sparkling water|مياه فوارة|",
  "tea|Black tea bags|شاي أسود|coffee_tea|100 pcs|20|شاي|tea bags|شاهي;شاي|اخضر;نعناع;بابونج",
  "green_tea|Green tea|شاي أخضر|coffee_tea|100 pcs|23|شاي اخضر|green tea||",
  "loose_tea|Loose tea|شاي فرط|coffee_tea|400 g|25|شاي فرط|loose tea|شاهي فرط|",
  "karak|Karak tea|شاي كرك|coffee_tea|10 pcs|15|كرك|karak tea|كرك|",
  "arabic_coffee|Arabic coffee|قهوة عربية|coffee_tea|250 g|30|قهوة عربية|arabic coffee|قهوة|سريعة;نسكافيه",
  "coffee_beans|Coffee beans|قهوة حب|coffee_tea|250 g|35|بن|coffee beans|بن|",
  "nescafe|Instant coffee|نسكافيه|coffee_tea|200 g|45|نسكافيه|nescafe|قهوة سريعة|",
  "coffee_mix|Coffee mix 3in1|قهوة 3 في 1|coffee_tea|30 pcs|30|3 في 1|3 in 1 coffee||",
  "cappuccino|Cappuccino sachets|كابتشينو|coffee_tea|10 pcs|18|كابتشينو|cappuccino||",
  "creamer|Coffee creamer|مبيض قهوة|coffee_tea|400 g|18|كوفي ميت|coffee creamer|كوفي ميت|",
  "hot_chocolate|Hot chocolate|شوكولاتة ساخنة|coffee_tea|400 g|20|شوكولاتة ساخنة|hot chocolate||",
  "baking_powder|Baking powder|بيكنج باودر|baking|110 g|6|بيكنج باودر|baking powder||",
  "yeast|Yeast|خميرة|baking|125 g|9|خميرة|yeast||",
  "vanilla|Vanilla|فانيلا|baking|50 g|5|فانيلا|vanilla||ايس;آيس;حليب;بسكويت;شاي",
  "cocoa|Cocoa powder|كاكاو|baking|250 g|15|كاكاو|cocoa powder||حليب;بسكويت",
  "cake_mix|Cake mix|خلطة كيك|baking|500 g|12|خلطة كيك|cake mix||",
  "custard|Custard powder|كاسترد|baking|300 g|8|كاسترد|custard||",
  "jelly|Jelly|جيلي|baking|85 g|2.5|جيلي|jelly||",
  "starch|Corn starch|نشا|baking|400 g|6|نشا|corn starch||",
  "icing_sugar|Icing sugar|سكر بودرة|baking|500 g|7|سكر بودرة|icing sugar||",
  "rose_water|Rose water|ماء ورد|baking|250 ml|5|ماء ورد|rose water||",
  "dates_paste|Date paste|عجينة تمر|baking|1 kg|12|عجينة تمر|date paste|معمول|",
  "nuts|Mixed nuts|مكسرات|baking|500 g|35|مكسرات|mixed nuts||",
  "almonds|Almonds|لوز|baking|250 g|20|لوز|almonds||شوكولاتة;حليب",
  "pistachio|Pistachio|فستق|baking|250 g|30|فستق حلبي|pistachio||آيس;ايس;شوكولاتة",
  "coconut|Desiccated coconut|جوز هند مبشور|baking|200 g|6|جوز الهند|coconut||حليب;زيت",
  "chips|Potato chips|شيبس|snacks|1 pcs|4.5|رقائق البطاطس|potato chips|شيبس|",
  "lays|Lay's chips|ليز|snacks|1 pcs|4.5|ليز|lays|ليز|",
  "chips_multipack|Chips multipack|شيبس كرتون|snacks|12 pcs|15|رقائق البطاطس 12|chips multipack||",
  "popcorn|Popcorn|فشار|snacks|1 pcs|5|فشار|popcorn||",
  "biscuits|Biscuits|بسكويت|snacks|1 pcs|11|بسكويت|biscuits||",
  "wafer|Wafers|ويفر|snacks|1 pcs|5|ويفر|wafer||",
  "crackers|Crackers|كراكرز|snacks|1 pcs|6|كراكر|crackers||",
  "cake|Cake bars|كيك|snacks|6 pcs|8|كيك|cake||خلطة",
  "croissant_pack|Packed croissants|كرواسون مغلف|snacks|6 pcs|10|كرواسون|croissant pack||",
  "peanuts|Peanuts|فول سوداني|snacks|300 g|8|فول سوداني|peanuts||زبدة",
  "sunflower_seeds|Sunflower seeds|حب دوار الشمس|snacks|250 g|8|حب|sunflower seeds|حب|زيت",
  "chocolate|Chocolate|شوكولاتة|candy|1 pcs|6|شوكولاتة|chocolate|شوكولاته;شكولاته|ساخنة;حليب;كاكاو",
  "mars|Mars|مارس|candy|1 pcs|3.5|مارس|mars||",
  "snickers|Snickers|سنيكرز|candy|1 pcs|3.5|سنيكرز|snickers||",
  "galaxy|Galaxy|جالكسي|candy|1 pcs|4|جالكسي|galaxy||",
  "kitkat|KitKat|كيت كات|candy|1 pcs|3.5|كيت كات|kitkat||",
  "kinder|Kinder|كيندر|candy|1 pcs|4|كيندر|kinder||",
  "chocolate_box|Chocolate box|علبة شوكولاتة|candy|1 pcs|45|شوكولاتة متنوعة|chocolate box||",
  "candy|Candy|حلوى|candy|1 pcs|5|حلوى|candy|حلاوة|",
  "gum|Chewing gum|علكة|candy|1 pcs|3|علكة|chewing gum|لبان|",
  "marshmallow|Marshmallow|مارشميلو|candy|1 pcs|6|مارشميلو|marshmallow||",
  "halawa|Halawa|حلاوة طحينية|candy|500 g|15|حلاوة طحينية|halawa||",
  "maamoul|Maamoul|معمول|candy|1 pcs|20|معمول|maamoul||",
  "tissues|Facial tissues|مناديل|household|5 pcs|25|مناديل وجه|facial tissues|مناديل;فاين;كلينكس|مطبخ;حمام;مبللة",
  "toilet_paper|Toilet paper|ورق تواليت|household|20 pcs|37.5|مناديل حمام|toilet paper|مناديل حمام|",
  "kitchen_towels|Kitchen towels|مناديل مطبخ|household|6 pcs|27|مناديل مطبخ|kitchen towel|مناديل مطبخ|",
  "wet_wipes|Wet wipes|مناديل مبللة|household|1 pcs|10|مناديل مبللة|wet wipes||",
  "dish_soap|Dish soap|سائل غسيل الصحون|household|1 L|15|سائل جلي|dishwashing liquid|فيري;صابون صحون|",
  "dishwasher|Dishwasher tablets|أقراص غسالة الصحون|household|1 pcs|50|اقراص غسالة الصحون|dishwasher tablets|فنش|",
  "laundry|Laundry detergent powder|مسحوق غسيل|household|3 kg|45|مسحوق غسيل|detergent powder|تايد;اريال;برسيل|",
  "laundry_liquid|Laundry liquid|سائل غسيل|household|3 L|40|سائل غسيل ملابس|laundry liquid||",
  "softener|Fabric softener|منعم ملابس|household|3 L|30|منعم|fabric softener|داوني;كمفورت|",
  "bleach|Bleach|كلوركس|household|1.8 L|17|كلوركس|bleach|مبيض|",
  "floor_cleaner|Floor cleaner|منظف أرضيات|household|1.8 L|20|منظف ارضيات|floor cleaner|ديتول|",
  "glass_cleaner|Glass cleaner|منظف زجاج|household|500 ml|12|منظف زجاج|glass cleaner||",
  "multi_cleaner|Multi-purpose cleaner|منظف متعدد الاستخدامات|household|1 L|15|منظف متعدد|multi purpose cleaner||",
  "air_freshener|Air freshener|معطر جو|household|300 ml|12|معطر جو|air freshener||",
  "insect_spray|Insect spray|مبيد حشرات|household|400 ml|18|مبيد حشرات|insect spray|بف باف|",
  "sponges|Sponges|اسفنج|household|5 pcs|8|اسفنج|sponges|ليف|",
  "gloves|Gloves|قفازات|household|1 pcs|8|قفازات|gloves||",
  "garbage_bags|Garbage bags|أكياس نفايات|plastic|1 pcs|11|اكياس نفايات|garbage bags|اكياس زبالة|",
  "foil|Aluminium foil|ورق ألمنيوم|plastic|1 pcs|15|ورق المنيوم|aluminium foil|قصدير|",
  "cling_film|Cling film|نايلون تغليف|plastic|1 pcs|10|نايلون تغليف|cling film|سلفان|",
  "food_bags|Food bags|أكياس حفظ الطعام|plastic|1 pcs|10|اكياس حفظ|food bags|اكياس سحاب|",
  "plastic_cups|Plastic cups|أكواب بلاستيك|plastic|50 pcs|8|اكواب بلاستيك|plastic cups||",
  "paper_cups|Paper cups|أكواب ورقية|plastic|50 pcs|10|اكواب ورق|paper cups||",
  "plastic_plates|Plastic plates|صحون بلاستيك|plastic|25 pcs|8|صحون بلاستيك|plastic plates||",
  "sufra|Table cover roll|سفرة بلاستيك|plastic|1 pcs|10|سفرة|table cover|سفرة|",
  "foil_trays|Foil trays|صواني ألمنيوم|plastic|10 pcs|12|صواني المنيوم|foil trays||",
  "baking_paper|Baking paper|ورق زبدة|plastic|1 pcs|10|ورق زبدة|baking paper||",
  "shampoo|Shampoo|شامبو|personal|400 ml|25|شامبو|shampoo||",
  "conditioner|Conditioner|بلسم|personal|400 ml|25|بلسم شعر|conditioner||شفاه",
  "hand_soap|Hand soap|صابون يدين|personal|500 ml|9|صابون|hand soap||صحون;غسيل",
  "soap_bar|Soap bars|صابون قطع|personal|4 pcs|12|صابون قطع|soap bar||",
  "body_wash|Body wash|شاور جل|personal|500 ml|20|شاور جل|body wash||",
  "toothpaste|Toothpaste|معجون أسنان|personal|100 ml|12|معجون اسنان|toothpaste||",
  "toothbrush|Toothbrush|فرشاة أسنان|personal|1 pcs|10|فرشاة اسنان|toothbrush||",
  "deodorant|Deodorant|مزيل عرق|personal|50 ml|22|مزيل عرق|deodorant||",
  "razor|Razors|شفرات حلاقة|personal|1 pcs|20|شفرات حلاقة|razors||",
  "cotton|Cotton pads|قطن|personal|80 pcs|13|قطن|cotton pads||",
  "sanitary|Sanitary pads|فوط صحية|personal|1 pcs|20|فوط صحية|sanitary pads||",
  "diapers|Diapers|حفاضات|baby|1 pcs|60|حفاضات|diapers|بامبرز;حفائض|",
  "baby_wipes|Baby wipes|مناديل أطفال|baby|1 pcs|12|مناديل اطفال|baby wipes||",
  "baby_milk|Baby formula|حليب أطفال|baby|400 g|60|حليب اطفال|baby formula||",
  "cerelac|Cerelac|سيريلاك|baby|400 g|40|سيريلاك|cerelac||"
];

const list = (s: string) => (s ? s.split(";").map((x) => x.trim()).filter(Boolean) : []);

export const CATALOG: CatalogItem[] = ROWS.map((row) => {
  const [id, en, ar, category, size, price, searchAr, searchEn, aliases, exclude] = row.split("|");
  return {
    id,
    en,
    ar,
    category: category as CategoryId,
    size,
    price: Number(price),
    search: { ar: searchAr, en: searchEn },
    aliases: list(aliases),
    exclude: list(exclude),
  };
});

/** Normalised text with the Arabic article dropped from each word ("البيض" → "بيض"). */
export const norm = (s: string) =>
  normalizeText(s)
    .split(" ")
    .map((w) => (w.startsWith("ال") && w.length > 4 ? w.slice(2) : w))
    .join(" ");

const index = CATALOG.map((item) => ({
  item,
  names: [item.en, item.ar].map(norm),
  keys: [item.en, item.ar, item.search.ar, item.search.en, ...item.aliases].map(norm),
}));

/** Catalog items whose name starts with or contains what the user typed, best first. */
export function suggestCatalog(text: string, limit = 8): CatalogItem[] {
  const q = norm(text);
  if (q.length < 2) return [];
  return index
    .map(({ item, keys }) => {
      const rank = keys.includes(q)
        ? 0
        : keys.some((k) => k.startsWith(q))
          ? 1
          : keys.some((k) => k.split(" ").some((w) => w.startsWith(q)))
            ? 2
            : keys.some((k) => k.includes(q))
              ? 3
              : 9;
      return { item, rank };
    })
    .filter((x) => x.rank < 9)
    .sort((a, b) => a.rank - b.rank || a.item.en.length - b.item.en.length)
    .slice(0, limit)
    .map((x) => x.item);
}

/**
 * The catalog item a list entry refers to: an exact name or alias first ("ماي" → water),
 * then the closest name that starts with it. "×2" style suffixes are ignored.
 */
export function matchCatalog(name: string): CatalogItem | undefined {
  const q = norm(name).replace(/\s*[x×]\s*\d+$/, "");
  if (!q) return undefined;
  return (
    index.find(({ names }) => names.includes(q))?.item ??
    index.find(({ keys }) => keys.includes(q))?.item ??
    index.find(({ names }) => names.some((k) => q.startsWith(k + " ") || k.startsWith(q + " ")))?.item
  );
}

/**
 * Rough price for a bought list entry the user didn't price: the catalog's typical pack price
 * times a whole-number quantity. Undefined for items that aren't in the catalog.
 */
export function estimatedPrice(item: { name: string; quantity: number | null }): number | undefined {
  const price = matchCatalog(item.name)?.price;
  if (price == null) return undefined;
  const qty = item.quantity != null && item.quantity >= 1 ? Math.round(item.quantity) : 1;
  return Math.round(price * qty * 100) / 100;
}

/** The search term to send to stores for a list entry. */
export function searchTermFor(name: string, lang: "ar" | "en"): string {
  const item = matchCatalog(name);
  return item ? item.search[lang] : name;
}

/** The catalog item whose store search term is exactly this (used on the server). */
export function catalogForSearch(term: string): CatalogItem | undefined {
  const q = norm(term);
  return index.find(({ item }) => norm(item.search.ar) === q || norm(item.search.en) === q)?.item ?? matchCatalog(term);
}
