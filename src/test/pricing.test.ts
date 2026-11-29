import { describe, expect, it } from "vitest";
import { cartTotals, unitPrice, DELIVERY_FEE } from "../lib/pricing";
import { seedMenu } from "../lib/menu-data";

const line = (unit: number, qty: number) => ({ key: "k", itemId: "i", name: "n", emoji: "", addonLabels: [], unitPrice: unit, quantity: qty });

describe("pricing", () => {
  it("adds size delta and addons to base price", () => {
    const item = seedMenu.find((m) => m.id === "sh-chicken")!;
    expect(unitPrice(item, "lg", ["cheese", "fries"])).toBe(3000 + 1000 + 1000 + 1500);
  });
  it("charges delivery below the free threshold", () => {
    expect(cartTotals([line(5000, 2)])).toEqual({ subtotal: 10000, delivery: DELIVERY_FEE, total: 10000 + DELIVERY_FEE });
  });
  it("delivers free at 30,000 IQD or more", () => {
    expect(cartTotals([line(15000, 2)]).delivery).toBe(0);
  });
  it("empty cart has no delivery fee", () => {
    expect(cartTotals([]).total).toBe(0);
  });
});
