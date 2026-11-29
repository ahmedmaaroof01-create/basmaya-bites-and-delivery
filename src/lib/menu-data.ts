export type SizeOption = { id: string; label: string; priceDelta: number };
export type AddonOption = { id: string; label: string; price: number };
export type Category = { id: string; name: string; emoji: string };
export type MenuItem = {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  price: number;
  emoji: string;
  available: boolean;
  popular?: boolean;
  imageUrl?: string;
  sizes: SizeOption[];
  addons: AddonOption[];
};

export const COMPLEXES = [
  "المجمع A", "المجمع B", "المجمع C", "المجمع D", "المجمع E",
  "المجمع F", "المجمع G", "المجمع H", "المجمع I", "المجمع J",
];

export const categories: Category[] = [
  { id: "shawarma", name: "شاورما", emoji: "🌯" },
  { id: "grill", name: "مشويات", emoji: "🍢" },
  { id: "burger", name: "برغر", emoji: "🍔" },
  { id: "pizza", name: "بيتزا", emoji: "🍕" },
  { id: "sides", name: "مقبلات", emoji: "🥗" },
  { id: "drinks", name: "مشروبات", emoji: "🥤" },
];

const wrapSizes: SizeOption[] = [
  { id: "reg", label: "عادي", priceDelta: 0 },
  { id: "lg", label: "كبير", priceDelta: 1000 },
];
const mealSizes: SizeOption[] = [
  { id: "single", label: "نفر واحد", priceDelta: 0 },
  { id: "double", label: "نفرين", priceDelta: 9000 },
];
const pizzaSizes: SizeOption[] = [
  { id: "s", label: "صغير", priceDelta: 0 },
  { id: "m", label: "وسط", priceDelta: 3000 },
  { id: "l", label: "كبير", priceDelta: 6000 },
];
const cheese: AddonOption = { id: "cheese", label: "جبن إضافي", price: 1000 };
const fries: AddonOption = { id: "fries", label: "بطاطا", price: 1500 };
const garlic: AddonOption = { id: "garlic", label: "ثومية إضافية", price: 500 };
const pepsi: AddonOption = { id: "pepsi", label: "بيبسي", price: 750 };

export const seedMenu: MenuItem[] = [
  { id: "sh-chicken", categoryId: "shawarma", name: "شاورما دجاج", description: "خبز صاج، دجاج متبل، ثومية ومخلل", price: 3000, emoji: "🌯", available: true, popular: true, sizes: wrapSizes, addons: [cheese, fries, garlic] },
  { id: "sh-meat", categoryId: "shawarma", name: "شاورما لحم", description: "لحم غنم متبل مع طحينة وبصل وطماطم", price: 4000, emoji: "🌯", available: true, sizes: wrapSizes, addons: [cheese, fries] },
  { id: "sh-plate", categoryId: "shawarma", name: "صحن شاورما عربي", description: "شاورما مقطعة مع بطاطا وثومية ومخلل", price: 7000, emoji: "🍽️", available: true, popular: true, sizes: mealSizes, addons: [garlic, pepsi] },
  { id: "gr-kebab", categoryId: "grill", name: "كباب عراقي", description: "أسياخ كباب لحم مع رز وخبز وطماطم مشوية", price: 9000, emoji: "🍢", available: true, popular: true, sizes: mealSizes, addons: [pepsi] },
  { id: "gr-tikka", categoryId: "grill", name: "تكة دجاج", description: "قطع دجاج متبلة مشوية على الفحم", price: 8000, emoji: "🍗", available: true, sizes: mealSizes, addons: [pepsi, fries] },
  { id: "gr-mix", categoryId: "grill", name: "مشكل مشاوي", description: "كباب وتكة وأوصال مع المقبلات", price: 15000, emoji: "🔥", available: true, sizes: mealSizes, addons: [pepsi] },
  { id: "bg-classic", categoryId: "burger", name: "برغر كلاسيك", description: "لحم بقري، خس، طماطم، صوص خاص", price: 5000, emoji: "🍔", available: true, sizes: [{ id: "single", label: "عادي", priceDelta: 0 }, { id: "double", label: "دبل", priceDelta: 2500 }], addons: [cheese, fries, pepsi] },
  { id: "bg-crispy", categoryId: "burger", name: "كرسبي دجاج", description: "صدر دجاج مقرمش مع مايونيز وخس", price: 4500, emoji: "🍔", available: true, sizes: [{ id: "single", label: "عادي", priceDelta: 0 }, { id: "double", label: "دبل", priceDelta: 2000 }], addons: [cheese, fries, pepsi] },
  { id: "pz-marg", categoryId: "pizza", name: "بيتزا مارغريتا", description: "صلصة طماطم وجبن موزاريلا", price: 6000, emoji: "🍕", available: true, sizes: pizzaSizes, addons: [cheese] },
  { id: "pz-chicken", categoryId: "pizza", name: "بيتزا دجاج باربكيو", description: "دجاج، بصل، فلفل وصوص باربكيو", price: 8000, emoji: "🍕", available: true, sizes: pizzaSizes, addons: [cheese] },
  { id: "sd-hummus", categoryId: "sides", name: "حمص بالطحينة", description: "حمص ناعم مع زيت زيتون", price: 2500, emoji: "🥣", available: true, sizes: [], addons: [] },
  { id: "sd-salad", categoryId: "sides", name: "سلطة عربية", description: "خيار، طماطم، بقدونس وليمون", price: 2000, emoji: "🥗", available: true, sizes: [], addons: [] },
  { id: "sd-fries", categoryId: "sides", name: "بطاطا مقلية", description: "مقرمشة ومملحة", price: 2000, emoji: "🍟", available: true, sizes: [{ id: "reg", label: "عادي", priceDelta: 0 }, { id: "lg", label: "عائلي", priceDelta: 1500 }], addons: [cheese] },
  { id: "dr-laban", categoryId: "drinks", name: "لبن عيران", description: "لبن بارد طازج", price: 750, emoji: "🥛", available: true, sizes: [], addons: [] },
  { id: "dr-juice", categoryId: "drinks", name: "عصير برتقال طبيعي", description: "عصير طازج", price: 2000, emoji: "🍊", available: true, sizes: [], addons: [] },
  { id: "dr-soft", categoryId: "drinks", name: "مشروب غازي", description: "بيبسي، سفن أب، ميرندا", price: 750, emoji: "🥤", available: true, sizes: [], addons: [] },
];
