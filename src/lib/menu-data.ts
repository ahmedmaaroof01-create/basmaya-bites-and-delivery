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
