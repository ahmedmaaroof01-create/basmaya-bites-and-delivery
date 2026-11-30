import { useSyncExternalStore } from "react";
import { loadStorefront } from "./supabase-api";
import type { Category, MenuItem } from "./menu-data";
import type { CartLine } from "./pricing";

export type OrderStatus = "pending" | "confirmed" | "modified" | "preparing" | "out_for_delivery" | "delivered" | "rejected" | "cancelled";
export const STATUS_FLOW: OrderStatus[] = ["pending", "confirmed", "preparing", "out_for_delivery", "delivered"];
export const STATUS_LABELS: Record<OrderStatus, string> = {
  pending: "بانتظار التأكيد",
  confirmed: "تم التأكيد",
  modified: "تعديل بانتظار الموافقة",
  preparing: "قيد التحضير",
  out_for_delivery: "في الطريق",
  delivered: "تم التوصيل",
  rejected: "مرفوض",
  cancelled: "ملغي",
};

export type Address = {
  name: string; phone: string; complex: string; block: string;
  building: string; apartment: string; notes: string;
};

type State = {
  menu: MenuItem[];
  categories: Category[];
  cart: CartLine[];
  deliveryAreaId: string;
  deliveryFee: number;
  estimatedDeliveryMinutes: number;
  freeDeliveryThreshold: number;
  catalogStatus: "loading" | "ready" | "error";
  catalogError: string;
  trialMode: boolean;
  syntheticDataOnly: boolean;
  restaurantAddress: string;
  openingHours: string;
  logoUrl: string;
};
const CART_KEY = "mat3amkom-cart-v2";
const initial: State = {
  menu: [], categories: [], cart: [], deliveryAreaId: "", deliveryFee: 1000, estimatedDeliveryMinutes: 0, freeDeliveryThreshold: 30000,
  catalogStatus: "loading", catalogError: "", trialMode: false, syntheticDataOnly: false, restaurantAddress: "مدينة بسماية", openingHours: "", logoUrl: "",
};
let state: State = initial;
let loaded = false;
let catalogPromise: Promise<void> | null = null;
const listeners = new Set<() => void>();

function loadCart() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(CART_KEY);
    if (raw) state = { ...state, cart: JSON.parse(raw) as CartLine[] };
  } catch {
    window.localStorage.removeItem(CART_KEY);
  }
  window.addEventListener("storage", (event) => {
    if (event.key === CART_KEY) {
      try { state = { ...state, cart: event.newValue ? JSON.parse(event.newValue) as CartLine[] : [] }; }
      catch { state = { ...state, cart: [] }; }
      listeners.forEach((listener) => listener());
    }
  });
}
function publish(next: Partial<State>) {
  state = { ...state, ...next };
  if (typeof window !== "undefined" && next.cart) {
    try { window.localStorage.setItem(CART_KEY, JSON.stringify(state.cart)); } catch { /* storage quota */ }
  }
  listeners.forEach((listener) => listener());
}
function subscribe(listener: () => void) {
  loadCart();
  listeners.add(listener);
  return () => listeners.delete(listener);
}
export function useStore<T>(selector: (value: State) => T): T {
  return useSyncExternalStore(subscribe, () => { loadCart(); return selector(state); }, () => selector(initial));
}

export const actions = {
  async loadCatalog() {
    if (catalogPromise) return catalogPromise;
    catalogPromise = loadStorefront().then((data) => {
      publish({ menu: data.menu, categories: data.categories, deliveryAreaId: data.deliveryAreaId, deliveryFee: data.deliveryFee, estimatedDeliveryMinutes: data.estimatedDeliveryMinutes, freeDeliveryThreshold: data.freeDeliveryThreshold, trialMode: data.trialMode, syntheticDataOnly: data.syntheticDataOnly, restaurantAddress: data.restaurantAddress, openingHours: data.openingHours, logoUrl: data.logoUrl, catalogStatus: "ready", catalogError: "" });
    }).catch((error: unknown) => {
      publish({ catalogStatus: "error", catalogError: error instanceof Error ? error.message : "تعذر تحميل القائمة" });
    }).finally(() => { catalogPromise = null; });
    return catalogPromise;
  },
  addToCart(line: Omit<CartLine, "key">) {
    loadCart();
    const key = `${line.itemId}|${line.sizeLabel ?? ""}|${line.addonLabels.join(",")}`;
    const existing = state.cart.find((item) => item.key === key);
    publish({ cart: existing
      ? state.cart.map((item) => item.key === key ? { ...item, quantity: item.quantity + line.quantity } : item)
      : [...state.cart, { ...line, key }] });
  },
  setQty(key: string, quantity: number) {
    publish({ cart: quantity <= 0 ? state.cart.filter((item) => item.key !== key) : state.cart.map((item) => item.key === key ? { ...item, quantity } : item) });
  },
  clearCart() { publish({ cart: [] }); },
};
