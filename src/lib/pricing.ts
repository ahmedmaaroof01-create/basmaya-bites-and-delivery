import type { MenuItem } from "./menu-data";

export const DELIVERY_FEE = 2000;
export const FREE_DELIVERY_THRESHOLD = 30000;

export type CartLine = {
  key: string;
  itemId: string;
  name: string;
  emoji: string;
  sizeLabel?: string;
  addonLabels: string[];
  unitPrice: number;
  quantity: number;
};

export function unitPrice(item: MenuItem, sizeId: string | undefined, addonIds: string[]): number {
  const size = item.sizes.find((s) => s.id === sizeId);
  const addons = item.addons.filter((a) => addonIds.includes(a.id)).reduce((s, a) => s + a.price, 0);
  return item.price + (size?.priceDelta ?? 0) + addons;
}

export function cartTotals(lines: CartLine[]) {
  const subtotal = lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
  const delivery = subtotal === 0 || subtotal >= FREE_DELIVERY_THRESHOLD ? 0 : DELIVERY_FEE;
  return { subtotal, delivery, total: subtotal + delivery };
}

export function formatIQD(n: number): string {
  return `${n.toLocaleString("en-US")} د.ع`;
}
