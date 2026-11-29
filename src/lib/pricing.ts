import type { MenuItem } from "./menu-data";

export const DELIVERY_FEE = 1000;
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
  const size = item.sizes.find((option) => option.id === sizeId);
  const addons = item.addons.filter((option) => addonIds.includes(option.id)).reduce((sum, option) => sum + option.price, 0);
  return item.price + (size?.priceDelta ?? 0) + addons;
}
export function cartTotals(lines: CartLine[], deliveryFee = DELIVERY_FEE, freeDeliveryThreshold = FREE_DELIVERY_THRESHOLD) {
  const subtotal = lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0);
  const delivery = subtotal === 0 || freeDeliveryThreshold > 0 && subtotal >= freeDeliveryThreshold ? 0 : deliveryFee;
  return { subtotal, delivery, total: subtotal + delivery };
}
export function formatIQD(value: number): string {
  return `${value.toLocaleString("en-US")} د.ع`;
}
