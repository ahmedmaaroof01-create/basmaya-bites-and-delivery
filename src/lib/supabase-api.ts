import { supabase } from "@/integrations/supabase/client";
import type { Category, MenuItem } from "./menu-data";
import type { CartLine } from "./pricing";

const SUPABASE_URL = import.meta.env["VITE_SUPABASE_URL"]?.replace(/\/$/, "");
const SUPABASE_KEY = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] || import.meta.env["VITE_SUPABASE_ANON_KEY"];
const FUNCTION_URL = SUPABASE_URL ? `${SUPABASE_URL}/functions/v1/city-food-api` : "";

function config() {
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    throw new Error("إعدادات اتصال قاعدة البيانات غير مكتملة. تحقق من VITE_SUPABASE_URL و VITE_SUPABASE_PUBLISHABLE_KEY أو VITE_SUPABASE_ANON_KEY.");
  }
  return { url: SUPABASE_URL, key: SUPABASE_KEY };
}

export function buildSupabaseHeaders(key: string, token?: string, extra?: HeadersInit): Headers {
  const headers = new Headers(extra);
  headers.set("apikey", key);
  headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);
  else headers.delete("Authorization");
  return headers;
}

async function request<T>(path: string, init: RequestInit = {}, token?: string): Promise<T> {
  const { url, key } = config();
  const response = await fetch(`${url}${path}`, {
    ...init,
    headers: buildSupabaseHeaders(key, token, init.headers),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload?.error || payload?.message || "تعذر الاتصال بالخادم");
  return payload as T;
}

async function functionRequest<T>(route: string, method = "GET", body?: unknown, token?: string): Promise<T> {
  config();
  const response = await fetch(`${FUNCTION_URL}/${route}`, {
    method,
    headers: {
      apikey: config().key,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload?.error || "تعذر تنفيذ العملية");
  return payload as T;
}

const categoryEmoji: Record<string, string> = {
  sandwiches: "🥪", crispy: "🍗", appetizers: "🍟", pizza: "🍕", drinks: "🥤",
};

type CategoryRow = { id: string; slug: string; name_ar: string; icon_emoji?: string; sort_order: number };
type ProductRow = {
  id: string; name_ar: string; description_ar: string | null; price_iqd: number | string | null; base_price: number | string;
  large_price_iqd: number | string | null; is_available: boolean; is_featured: boolean; image_path: string | null;
  category_id: string | null; sort_order: number; image_url: string | null;
};
type DeliveryAreaRow = { id: string; delivery_fee: number | string; minimum_order: number | string; estimated_minutes?: number | null };

export type StorefrontData = { categories: Category[]; menu: MenuItem[]; deliveryAreaId: string; deliveryFee: number; estimatedDeliveryMinutes: number; freeDeliveryThreshold: number; trialMode: boolean; syntheticDataOnly: boolean; restaurantAddress: string; openingHours: string; logoUrl: string };

export async function loadStorefront(): Promise<StorefrontData> {
  const [cats, products, areas, configData] = await Promise.all([
    request<CategoryRow[]>("/rest/v1/city_food_categories?select=id,slug,name_ar,icon_emoji,sort_order&is_active=eq.true&order=sort_order.asc"),
    request<ProductRow[]>("/rest/v1/city_food_products?select=id,name_ar,description_ar,price_iqd,base_price,large_price_iqd,is_available,is_featured,image_path,image_url,category_id,sort_order&is_available=eq.true&order=sort_order.asc"),
    request<DeliveryAreaRow[]>("/rest/v1/city_food_delivery_areas?select=id,delivery_fee,minimum_order,estimated_minutes&is_active=eq.true&order=sort_order.asc"),
    functionRequest<{ trialMode: boolean; syntheticDataOnly: boolean; deliveryFee: number; freeDeliveryThreshold: number; restaurantAddress: string; openingHours: string; logoUrl: string }>("storefront-config"),
  ]);
  const categories: Category[] = cats.map((c) => ({ id: c.slug, name: c.name_ar, emoji: c.icon_emoji || categoryEmoji[c.slug] || "🍽️" }));
  const menu: MenuItem[] = products.map((p) => {
    const price = Number(p.price_iqd ?? p.base_price ?? 0);
    const large = p.large_price_iqd == null ? null : Number(p.large_price_iqd);
    return {
      id: p.id,
      categoryId: cats.find((c) => c.id === p.category_id)?.slug || "other",
      name: p.name_ar,
      description: p.description_ar || "",
      price,
      ...((p.image_path || p.image_url) ? { imageUrl: p.image_path || p.image_url || "" } : {}),
      available: p.is_available === true,
      popular: p.is_featured === true,
      sizes: large !== null && large > price
        ? [{ id: "regular", label: "عادي", priceDelta: 0 }, { id: "large", label: "كبير", priceDelta: large - price }]
        : [],
      addons: [],
    };
  });
  const area = areas[0];
  return { categories, menu, deliveryAreaId: area?.id || "", deliveryFee: Number(area?.delivery_fee ?? configData.deliveryFee ?? 0), estimatedDeliveryMinutes: Number(area?.estimated_minutes ?? 0), freeDeliveryThreshold: Number(configData.freeDeliveryThreshold || 0), trialMode: configData.trialMode, syntheticDataOnly: configData.syntheticDataOnly, restaurantAddress: configData.restaurantAddress || "مدينة بسماية", openingHours: configData.openingHours || "", logoUrl: configData.logoUrl || "" };
}

export type CreatedOrder = { ok: true; orderNumber: number; trackingToken: string; total: number };

// Give each browser installation a durable Supabase Auth identity. Anonymous Auth
// sessions are persisted by supabase-js and let the server attach future orders to
// the same customer without asking for an order number or tracking code.
export async function ensureCustomerIdentity() {
  const { data: current } = await supabase.auth.getSession();
  if (current.session) return current.session;
  const { data, error } = await supabase.auth.signInAnonymously();
  if (error) {
    // Keep guest checkout available if anonymous sign-ins are disabled in Supabase.
    console.warn("Anonymous customer identity is unavailable; keeping secure guest tracking.", error.message);
    return null;
  }
  return data.session;
}

export async function createOrder(input: {
  customerName: string; customerPhone: string; complex: string; block: string;
  building: string; apartment: string; notes: string; lines: CartLine[]; deliveryAreaId: string;
  latitude?: number; longitude?: number;
}): Promise<CreatedOrder> {
  await ensureCustomerIdentity();
  const { data: authData } = await supabase.auth.getSession();
  return functionRequest("orders", "POST", {
    customerName: input.customerName,
    customerPhone: input.customerPhone,
    address: {
      deliveryAreaId: input.deliveryAreaId,
      addressText: [input.complex, `بلوك ${input.block}`].filter(Boolean).join(" / "),
      buildingLetter: "",
      buildingNumber: input.building,
      apartmentNumber: input.apartment,
      ...(input.latitude != null && input.longitude != null ? { latitude: input.latitude, longitude: input.longitude } : {}),
    },
    note: input.notes,
    items: input.lines.map((line) => ({
      productId: line.itemId,
      quantity: line.quantity,
      size: /كبير|دبل|large/i.test(line.sizeLabel || "") ? "large" : "regular",
    })),
  }, authData.session?.access_token);
}

export type TrackingResult = {
  order: { order_number: number; status: string; total_iqd: number; admin_note?: string };
  items: { product_name_ar: string; quantity: number; line_total_iqd: number }[];
  events: { previous_status: string | null; new_status: string; reason: string; created_at: string }[];
};
export async function trackOrder(orderNumber: string | number, trackingToken: string) {
  return functionRequest<TrackingResult>("track", "POST", { orderNumber: Number(orderNumber), trackingToken });
}

export async function requestAdminCode(email: string) {
  return request<{ message?: string }>("/auth/v1/otp", {
    method: "POST",
    body: JSON.stringify({ email, create_user: true }),
  });
}

export async function verifyAdminCode(email: string, token: string) {
  return request<{ access_token: string; refresh_token: string; user: { id: string; email: string } }>("/auth/v1/verify", {
    method: "POST",
    body: JSON.stringify({ email, token, type: "email" }),
  });
}

export async function bootstrapAdmin(accessToken: string) {
  return functionRequest<{ ok: boolean; permissions: string }>("admin/bootstrap", "POST", {}, accessToken);
}

/**
 * Public administration mode: no user session or OTP is required.
 * The edge function currently executes these routes with its server-side service role.
 */
export async function adminRequest<T>(route: string, method: string, body: unknown, _accessToken?: string) {
  return functionRequest<T>(route, method, body);
}

const TRACKING_KEY = "mat3amkom-tracking-v1";
export function saveTrackingCredentials(orderNumber: number, trackingToken: string) {
  if (typeof window === "undefined") return;
  try {
    const current = JSON.parse(window.localStorage.getItem(TRACKING_KEY) || "{}");
    current[String(orderNumber)] = trackingToken;
    window.localStorage.setItem(TRACKING_KEY, JSON.stringify(current));
  } catch { /* storage unavailable */ }
}
export function getTrackingToken(orderNumber: string | number): string {
  if (typeof window === "undefined") return "";
  try {
    const current = JSON.parse(window.localStorage.getItem(TRACKING_KEY) || "{}");
    return String(current[String(orderNumber)] || "");
  } catch { return ""; }
}

const ADMIN_TOKEN_KEY = "mat3amkom-admin-access-token";
export function saveAdminAccessToken(token: string) {
  if (typeof window !== "undefined") window.localStorage.setItem(ADMIN_TOKEN_KEY, token);
}
export function getAdminAccessToken() {
  return typeof window === "undefined" ? "" : window.localStorage.getItem(ADMIN_TOKEN_KEY) || "";
}
export function clearAdminAccessToken() {
  if (typeof window !== "undefined") window.localStorage.removeItem(ADMIN_TOKEN_KEY);
}

export type ReservationItemInput = { productId: string; quantity: number; size?: "regular" | "large" };
export type ReservationRecord = {
  id: string; reservation_number: number; status: string; starts_at: string; ends_at: string;
  party_size: number; customer_name: string; customer_phone: string; preorder_subtotal: number;
  notes?: string | null; table_id?: string | null; qrPayload?: string | null;
  items?: { id: string; product_id: string | null; product_name: string; unit_price: number; quantity: number; line_total: number; selected_options: unknown[] }[];
};
export async function requestCustomerOtp(phone: string) {
  const cleaned = phone.replace(/\s/g, "");
  const normalized = /^07\d{9}$/.test(cleaned) ? "+964" + cleaned.slice(1) : cleaned;
  const { error } = await supabase.auth.signInWithOtp({ phone: normalized, options: { channel: "sms" } });
  if (error) throw new Error(error.message);
}
export async function verifyCustomerOtp(phone: string, token: string) {
  const cleaned = phone.replace(/\s/g, "");
  const normalized = /^07\d{9}$/.test(cleaned) ? "+964" + cleaned.slice(1) : cleaned;
  const { data, error } = await supabase.auth.verifyOtp({ phone: normalized, token: token.trim(), type: "sms" });
  if (error) throw new Error(error.message);
  return data;
}
export async function createReservation(input: { customerName: string; customerPhone: string; partySize: number; startsAt: string; durationMinutes?: number; notes?: string; items: ReservationItemInput[] }) {
  const session = await ensureCustomerIdentity();
  if (!session?.access_token) throw new Error("تعذر إنشاء حساب رقمي لهذا الجهاز. تحقق من تفعيل Anonymous Sign-ins في Supabase.");
  return functionRequest<{ ok: true; reservation: ReservationRecord }>("reservations", "POST", input, session.access_token);
}
export async function loadCustomerReservations() {
  const session = await ensureCustomerIdentity();
  if (!session?.access_token) throw new Error("حساب العميل غير متاح على هذا الجهاز");
  return functionRequest<{ reservations: ReservationRecord[] }>("reservations", "GET", undefined, session.access_token);
}
export async function loadAdminReservations(accessToken: string) {
  return adminRequest<{ reservations: ReservationRecord[] }>("admin/reservations", "GET", undefined, accessToken);
}
export async function updateAdminReservation(accessToken: string, input: { id: string; status?: string; tableId?: string | null; note?: string }) {
  return adminRequest<{ ok: boolean; qrPayload?: string | null }>("admin/reservations", "PATCH", input, accessToken);
}
export type AdminCheckInPreview = {
  canCheckIn: boolean;
  reason: string | null;
  reservation: {
    id: string; reservation_number: number; customer_name: string; customer_phone: string;
    starts_at: string; ends_at: string; party_size: number; status: string; notes: string | null;
    preorder_subtotal: number; table_id: string | null;
    city_food_restaurant_tables?: { table_code: string; display_name: string } | null;
    items: { id: string; product_name: string; quantity: number; line_total: number }[];
  };
};
export async function previewAdminCheckIn(accessToken: string, qrPayload: string) {
  return adminRequest<AdminCheckInPreview>("admin/reservation-check-in-preview", "POST", { qrPayload }, accessToken);
}
export async function adminCheckInReservation(accessToken: string, qrPayload: string) {
  return adminRequest<{ ok: boolean; checkedIn: boolean; reservationId: string }>("admin/reservation-check-in", "POST", { qrPayload }, accessToken);
}
export async function loadAdminTables(accessToken: string) {
  return adminRequest<{ tables: { id: string; table_code: string; display_name: string; capacity: number; area_name?: string; is_active: boolean; sort_order: number }[] }>("admin/tables", "GET", undefined, accessToken);
}
export async function saveAdminTable(accessToken: string, input: { id?: string; table_code: string; display_name: string; capacity: number; area_name?: string; is_active?: boolean; sort_order?: number }) {
  return adminRequest<{ ok: boolean }>("admin/tables", input.id ? "PATCH" : "POST", input, accessToken);
}

export async function getReservationQrImage(reservationId: string) {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("سجّل الدخول أولاً");
  const { url, key } = config();
  const response = await fetch(`${url}/functions/v1/city-food-api/reservation-qr?id=${encodeURIComponent(reservationId)}`, {
    headers: { apikey: key, Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(payload?.error || "تعذر تحميل رمز الحجز");
  }
  return URL.createObjectURL(await response.blob());
}

export async function deleteAdminTable(accessToken: string, id: string) {
  return adminRequest<{ ok: boolean }>("admin/tables", "DELETE", { id }, accessToken);
}

export type CustomerOrder = {
  id: string; order_number: number; status: string; total: number; created_at: string;
  admin_note?: string | null;
  order_items: { product_name: string; quantity: number; line_total: number }[];
  city_food_order_status_events?: { previous_status: string | null; new_status: string; reason: string; created_at: string }[];
};
export async function loadMyOrders() {
  const session = await ensureCustomerIdentity();
  if (!session?.access_token) throw new Error("هوية العميل غير متاحة على هذا الجهاز");
  return functionRequest<{ orders: CustomerOrder[] }>("my-orders", "GET", undefined, session.access_token);
}
