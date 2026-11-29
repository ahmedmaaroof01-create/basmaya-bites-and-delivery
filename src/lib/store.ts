import { useSyncExternalStore } from "react";
import { seedMenu, type MenuItem } from "./menu-data";
import type { CartLine } from "./pricing";

export type OrderStatus = "received" | "preparing" | "on_the_way" | "delivered" | "cancelled";
export const STATUS_FLOW: OrderStatus[] = ["received", "preparing", "on_the_way", "delivered"];
export const STATUS_LABELS: Record<OrderStatus, string> = {
  received: "تم الاستلام",
  preparing: "قيد التحضير",
  on_the_way: "في الطريق",
  delivered: "تم التوصيل",
  cancelled: "ملغي",
};

export type Address = {
  name: string;
  phone: string;
  complex: string;
  block: string;
  building: string;
  apartment: string;
  notes: string;
};

export type Order = {
  id: string;
  createdAt: string;
  lines: CartLine[];
  subtotal: number;
  delivery: number;
  total: number;
  address: Address;
  status: OrderStatus;
  history: { status: OrderStatus; at: string }[];
};

type State = { menu: MenuItem[]; cart: CartLine[]; orders: Order[] };

const KEY = "cityfood-basmaya-v1";
const initial: State = { menu: seedMenu, cart: [], orders: [] };
let state: State = initial;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) state = { ...initial, ...(JSON.parse(raw) as Partial<State>) };
  } catch {
    /* ignore corrupt storage */
  }
  window.addEventListener("storage", (e) => {
    if (e.key === KEY && e.newValue) {
      state = JSON.parse(e.newValue) as State;
      listeners.forEach((l) => l());
    }
  });
}

function set(next: Partial<State>) {
  state = { ...state, ...next };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage full */
  }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  load();
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useStore<T>(select: (s: State) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => {
      load();
      return select(state);
    },
    () => select(initial),
  );
}

export const actions = {
  addToCart(line: Omit<CartLine, "key">) {
    const key = `${line.itemId}|${line.sizeLabel ?? ""}|${line.addonLabels.join(",")}`;
    const existing = state.cart.find((l) => l.key === key);
    set({
      cart: existing
        ? state.cart.map((l) => (l.key === key ? { ...l, quantity: l.quantity + line.quantity } : l))
        : [...state.cart, { ...line, key }],
    });
  },
  setQty(key: string, quantity: number) {
    set({
      cart: quantity <= 0 ? state.cart.filter((l) => l.key !== key) : state.cart.map((l) => (l.key === key ? { ...l, quantity } : l)),
    });
  },
  clearCart() {
    set({ cart: [] });
  },
  placeOrder(o: Omit<Order, "id" | "createdAt" | "status" | "history">): string {
    const now = new Date().toISOString();
    const id = `CF-${Math.floor(1000 + Math.random() * 9000)}${state.orders.length}`;
    set({ orders: [{ ...o, id, createdAt: now, status: "received", history: [{ status: "received", at: now }] }, ...state.orders], cart: [] });
    return id;
  },
  setStatus(id: string, status: OrderStatus) {
    const at = new Date().toISOString();
    set({ orders: state.orders.map((o) => (o.id === id ? { ...o, status, history: [...o.history, { status, at }] } : o)) });
  },
  saveItem(item: MenuItem) {
    const exists = state.menu.some((m) => m.id === item.id);
    set({ menu: exists ? state.menu.map((m) => (m.id === item.id ? item : m)) : [...state.menu, item] });
  },
  deleteItem(id: string) {
    set({ menu: state.menu.filter((m) => m.id !== id) });
  },
  resetMenu() {
    set({ menu: seedMenu });
  },
};
