import QRCode from "npm:qrcode@1.5.4";
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const BASE = `${SUPABASE_URL}/rest/v1`;
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
};

function reply(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: cors });
}
function fail(message: string, status = 400) {
  return reply({ error: message }, status);
}
async function db(path: string, init: RequestInit = {}) {
  const response = await fetch(`${BASE}/${path}`, {
    ...init,
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
      ...(init.headers || {}),
    },
  });
  const text = await response.text();
  let data: any = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!response.ok) throw new Error(typeof data === "object" ? data?.message || data?.hint || "Database request failed" : "Database request failed");
  return data;
}
const enc = new TextEncoder();
async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", enc.encode(value));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}
function baghdadDateKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Baghdad", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(date);
  const value = (type: string) => parts.find((part) => part.type === type)?.value || "";
  return `${value("year")}-${value("month")}-${value("day")}`;
}
function cleanText(value: unknown, max = 200) {
  return String(value ?? "").trim().slice(0, max);
}
async function body(req: Request) {
  try { return await req.json(); } catch { return {}; }
}
async function settings() {
  const rows = await db("city_food_settings?select=key,value");
  return Object.fromEntries((rows || []).map((r: any) => [r.key, r.value]));
}

async function dispatchPush(eventKey: string, orderNumber: number, audience: "customer" | "admin" | "both", userId?: string, status?: string) {
  const url = Deno.env.get("SUPABASE_URL") || "";
  if (!url || !SERVICE_KEY) return;
  try {
    await fetch(`${url.replace(/\/$/, "")}/functions/v1/push-dispatch`, {
      method: "POST",
      headers: { apikey: ANON_KEY || SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ eventKey, orderNumber, audience, userId, status }),
    });
  } catch (error) {
    console.warn("push-dispatch unavailable", error);
  }
}

async function reservationQrPayload(reservationId: string, endsAt: string) {
  const expires = Math.floor(new Date(endsAt).getTime() / 1000) + 2 * 60 * 60;
  const data = reservationId + "." + expires;
  const key = await crypto.subtle.importKey("raw", enc.encode(SERVICE_KEY), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, enc.encode(data));
  const sig = btoa(String.fromCharCode(...new Uint8Array(signature))).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
  return data + "." + sig;
}
async function verifyReservationQr(payload: string) {
  const parts = payload.split(".");
  if (parts.length !== 3 || !/^[0-9a-f-]{36}$/i.test(parts[0]) || !/^\d{10}$/.test(parts[1])) return null;
  const [id, expiry, signature] = parts;
  const data = id + "." + expiry;
  const key = await crypto.subtle.importKey("raw", enc.encode(SERVICE_KEY), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  const normalized = signature.replaceAll("-", "+").replaceAll("_", "/") + "=".repeat((4 - signature.length % 4) % 4);
  let bytes: Uint8Array;
  try { bytes = Uint8Array.from(atob(normalized), (ch) => ch.charCodeAt(0)); } catch { return null; }
  const valid = await crypto.subtle.verify("HMAC", key, bytes, enc.encode(data));
  if (!valid || Number(expiry) < Math.floor(Date.now() / 1000)) return null;
  return { id, expiry: Number(expiry) };
}

async function getProducts(ids: string[]) {
  const filter = ids.map((id) => `"${id}"`).join(",");
  return await db(`city_food_products?select=id,name_ar,price_iqd,base_price,large_price_iqd,is_available,image_path,category_id&id=in.(${encodeURIComponent(filter)})`);
}


const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY") || "";

async function authenticatedUser(req: Request) {
  const header = req.headers.get("authorization") || "";
  const token = header.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token || !ANON_KEY) return null;
  const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: ANON_KEY, Authorization: `Bearer ${token}` },
  });
  if (!response.ok) return null;
  try { return await response.json(); } catch { return null; }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const url = new URL(req.url);
  const marker = url.pathname.indexOf("/city-food-api");
  const route = (marker >= 0 ? url.pathname.slice(marker + "/city-food-api".length) : "").replace(/^\/+|\/+$/g, "");
  const method = req.method.toUpperCase();

  try {
    // PUBLIC ADMIN MODE: all admin/* endpoints are intentionally unauthenticated.
    // These endpoints use SERVICE_KEY and can read, create, update, and delete production data.
    if (route === "health" && method === "GET") {
      return reply({ ok: true, project: "MAT3AMKOM" });
    }
    if (route === "reservation-qr" && method === "GET") {
      const user = await authenticatedUser(req);
      if (!user?.id) return fail("سجّل الدخول لعرض رمز الحجز", 401);
      const id = cleanText(url.searchParams.get("id"), 80);
      if (!id) return fail("رقم الحجز مطلوب");
      const rows = await db(`city_food_reservations?select=id,customer_id,status,ends_at,qr_token_hash,qr_used_at&id=eq.${encodeURIComponent(id)}&customer_id=eq.${encodeURIComponent(user.id)}&limit=1`);
      const reservation = rows[0];
      if (!reservation || reservation.status !== "confirmed" || reservation.qr_used_at || !reservation.qr_token_hash) return fail("رمز QR غير متاح لهذا الحجز", 404);
      const payload = await reservationQrPayload(id, reservation.ends_at);
      if (await sha256(payload) !== reservation.qr_token_hash) return fail("تعذر التحقق من رمز الحجز", 409);
      const svg = await QRCode.toString(payload, { type: "svg", errorCorrectionLevel: "M", margin: 2, width: 320, color: { dark: "#090A0C", light: "#FFFFFF" } });
      return new Response(svg, { status: 200, headers: { ...cors, "Content-Type": "image/svg+xml; charset=utf-8", "Cache-Control": "private, no-store" } });
    }


    if (route === "my-orders" && method === "GET") {
      const user = await authenticatedUser(req);
      if (!user?.id) return fail("سجّل الدخول لعرض طلباتك", 401);
      const rows = await db(`city_food_orders?select=*,city_food_order_items(product_name,quantity,line_total,selected_options),city_food_order_status_events(previous_status,new_status,reason,created_at)&customer_id=eq.${encodeURIComponent(user.id)}&order=created_at.desc&limit=100`);
      return reply({ orders: (rows || []).map((order: any) => ({ ...order, order_items: order.city_food_order_items || [] })) });
    }

    if (route === "reservations" && method === "GET") {
      const user = await authenticatedUser(req);
      if (!user?.id) return fail("سجّل الدخول لعرض حجوزاتك", 401);
      const rows = await db(`city_food_reservations?select=*&customer_id=eq.${encodeURIComponent(user.id)}&order=starts_at.desc&limit=50`);
      const reservations = [];
      for (const row of rows) {
        const items = await db(`city_food_reservation_items?select=id,product_id,product_name,unit_price,quantity,selected_options,line_total&reservation_id=eq.${row.id}&order=created_at.asc`);
        const qrPayload = row.status === "confirmed" && !row.qr_used_at && row.qr_token_hash
          ? await reservationQrPayload(row.id, row.ends_at) : null;
        reservations.push({ ...row, items, qrPayload });
      }
      return reply({ reservations });
    }
    if (route === "reservations" && method === "POST") {
      const user = await authenticatedUser(req);
      if (!user?.id) return fail("يلزم إنشاء هوية رقمية لإجراء الحجز", 401);
      const input = await body(req);
      const customerName = cleanText(input.customerName || user.user_metadata?.full_name, 100);
      const rawPhone = cleanText(user.phone || input.customerPhone, 24).replace(/\s/g, "");
      const customerPhone = rawPhone.startsWith("+964") ? "0" + rawPhone.slice(4) : rawPhone;
      const partySize = Math.floor(Number(input.partySize));
      const startsAt = new Date(input.startsAt);
      const duration = Math.max(60, Math.min(180, Math.floor(Number(input.durationMinutes) || 90)));
      const endsAt = new Date(startsAt.getTime() + duration * 60000);
      const items = Array.isArray(input.items) ? input.items.slice(0, 30) : [];
      if (customerName.length < 2 || !/^07\d{9}$/.test(customerPhone)) return fail("أكمل اسمك ورقم هاتف عراقي صحيح", 422);
      if (!Number.isInteger(partySize) || partySize < 1 || partySize > 30) return fail("عدد الأشخاص غير صالح", 422);
      if (!Number.isFinite(startsAt.getTime()) || startsAt.getTime() < Date.now() + 30 * 60000 || startsAt.getTime() > Date.now() + 90 * 86400000) return fail("اختر موعداً بعد نصف ساعة وخلال التسعين يوماً القادمة", 422);
      const ids = [...new Set(items.map((x: any) => cleanText(x.productId, 80)).filter(Boolean))];
      const products = ids.length ? await getProducts(ids) : [];
      if (products.length !== ids.length) return fail("بعض أصناف الطلب المسبق لم تعد متاحة", 409);
      const productMap = new Map(products.map((p: any) => [p.id, p]));
      const normalized = [];
      let subtotal = 0;
      for (const item of items) {
        const product: any = productMap.get(cleanText(item.productId, 80));
        const quantity = Math.max(1, Math.min(30, Math.floor(Number(item.quantity) || 1)));
        const size = item.size === "large" ? "large" : "regular";
        if (!product || product.is_available !== true) return fail("أحد أصناف الطلب المسبق غير متاح", 409);
        const price = Number(size === "large" && product.large_price_iqd != null ? product.large_price_iqd : (product.price_iqd ?? product.base_price));
        if (!Number.isSafeInteger(price) || price < 0) return fail("سعر أحد الأصناف غير صالح", 409);
        const lineTotal = price * quantity;
        subtotal += lineTotal;
        normalized.push({ product_id: product.id, product_name: product.name_ar, unit_price: price, quantity, selected_options: [{ size }], line_total: lineTotal });
      }
      await db("city_food_customer_profiles?on_conflict=user_id", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify([{ user_id: user.id, full_name: customerName, phone: customerPhone }]) });
      const created = await db("city_food_reservations", { method: "POST", body: JSON.stringify([{ customer_id: user.id, customer_name: customerName, customer_phone: customerPhone, party_size: partySize, starts_at: startsAt.toISOString(), ends_at: endsAt.toISOString(), notes: cleanText(input.notes, 500), preorder_subtotal: subtotal }]) });
      const reservation = created[0];
      if (normalized.length) await db("city_food_reservation_items", { method: "POST", body: JSON.stringify(normalized.map((item) => ({ ...item, reservation_id: reservation.id }))) });
      await db("city_food_reservation_events", { method: "POST", body: JSON.stringify([{ reservation_id: reservation.id, previous_status: null, new_status: "pending", actor_user_id: user.id, note: "تم استلام طلب الحجز" }]) });
      return reply({ ok: true, reservation: { id: reservation.id, reservation_number: reservation.reservation_number, status: reservation.status, starts_at: reservation.starts_at, ends_at: reservation.ends_at, preorder_subtotal: subtotal } }, 201);
    }
    if (route === "reservation" && method === "GET") {
      const user = await authenticatedUser(req);
      if (!user?.id) return fail("سجّل الدخول لعرض الحجز", 401);
      const id = cleanText(url.searchParams.get("id"), 80);
      if (!id) return fail("رقم الحجز مطلوب");
      const rows = await db(`city_food_reservations?select=*&id=eq.${encodeURIComponent(id)}&customer_id=eq.${encodeURIComponent(user.id)}&limit=1`);
      if (!rows.length) return fail("الحجز غير موجود", 404);
      const row = rows[0];
      const items = await db(`city_food_reservation_items?select=*&reservation_id=eq.${row.id}`);
      const qrPayload = row.status === "confirmed" && !row.qr_used_at && row.qr_token_hash ? await reservationQrPayload(row.id, row.ends_at) : null;
      return reply({ reservation: { ...row, items, qrPayload } });
    }
    if (route === "admin/reservations" && method === "GET") {
      const rows = await db("city_food_reservations?select=*,city_food_restaurant_tables(id,table_code,display_name,capacity),city_food_reservation_items(*)&order=starts_at.asc&limit=300");
      // Normalize the embedded PostgREST relation to the field consumed by the admin UI.
      const reservations = (rows || []).map((reservation: any) => ({
        ...reservation,
        items: reservation.city_food_reservation_items || [],
      }));
      return reply({ reservations });
    }
    if (route === "admin/reservations" && method === "PATCH") {
      const input = await body(req);
      const id = cleanText(input.id, 80);
      const status = cleanText(input.status, 30);
      const tableId = input.tableId === null ? null : cleanText(input.tableId, 80);
      const allowed = ["confirmed", "rejected", "cancelled", "completed", "no_show"];
      if (!id || (!allowed.includes(status) && input.tableId === undefined)) return fail("تحديث الحجز غير صالح");
      const rows = await db(`city_food_reservations?select=*&id=eq.${encodeURIComponent(id)}&limit=1`);
      if (!rows.length) return fail("الحجز غير موجود", 404);
      const old = rows[0];
      const effectiveTableId = input.tableId !== undefined ? tableId : old.table_id;
      if (effectiveTableId && (input.tableId !== undefined || status === "confirmed")) {
        const tables = await db(`city_food_restaurant_tables?select=*&id=eq.${encodeURIComponent(effectiveTableId)}&is_active=eq.true&limit=1`);
        const assignedTable = tables[0];
        if (!assignedTable || Number(assignedTable.capacity) < Number(old.party_size)) return fail("الطاولة غير متاحة أو سعتها لا تكفي", 409);
        const conflicts = await db(`city_food_reservations?select=id&table_id=eq.${effectiveTableId}&id=neq.${id}&starts_at=lt.${encodeURIComponent(old.ends_at)}&ends_at=gt.${encodeURIComponent(old.starts_at)}&status=in.(confirmed,checked_in)`);
        if (conflicts.length) return fail("هذه الطاولة محجوزة في الموعد المحدد", 409);
      }
      const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (input.tableId !== undefined) patch.table_id = tableId;
      if (allowed.includes(status)) patch.status = status;
      if (status === "confirmed" && old.status !== "confirmed") {
        const qrPayload = await reservationQrPayload(id, old.ends_at);
        patch.qr_token_hash = await sha256(qrPayload);
        patch.qr_issued_at = new Date().toISOString();
        patch.qr_used_at = null;
      }
      if (status === "cancelled" || status === "rejected") { patch.qr_token_hash = null; patch.qr_used_at = null; }
      await db(`city_food_reservations?id=eq.${id}`, { method: "PATCH", body: JSON.stringify(patch) });
      if (allowed.includes(status) && status !== old.status) {
        await db("city_food_reservation_events", { method: "POST", body: JSON.stringify([{ reservation_id: id, previous_status: old.status, new_status: status, actor_user_id: (await authenticatedUser(req))?.id || null, note: cleanText(input.note, 300) }]) });
      }
      const qrPayload = status === "confirmed" ? await reservationQrPayload(id, old.ends_at) : null;
      return reply({ ok: true, qrPayload });
    }
    if (route === "admin/tables" && method === "GET") {
      return reply({ tables: await db("city_food_restaurant_tables?select=*&order=sort_order.asc,table_code.asc") });
    }
    if (route === "admin/tables" && ["POST", "PATCH"].includes(method)) {
      const input = await body(req);
      const record = { table_code: cleanText(input.table_code, 30), display_name: cleanText(input.display_name, 80), capacity: Math.max(1, Math.min(30, Math.floor(Number(input.capacity) || 1))), area_name: cleanText(input.area_name, 80), is_active: input.is_active !== false, sort_order: Math.floor(Number(input.sort_order) || 0), updated_at: new Date().toISOString() };
      if (!record.table_code || !record.display_name) return fail("أدخل رمز الطاولة واسمها");
      if (method === "PATCH") {
        const id = cleanText(input.id, 80);
        if (!id) return fail("معرّف الطاولة مطلوب");
        await db(`city_food_restaurant_tables?id=eq.${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(record) });
      } else await db("city_food_restaurant_tables", { method: "POST", body: JSON.stringify([record]) });
      return reply({ ok: true });
    }
    if (route === "admin/tables" && method === "DELETE") {
      const input = await body(req);
      const id = cleanText(input.id, 80);
      if (!id) return fail("معرّف الطاولة مطلوب");
      await db(`city_food_restaurant_tables?id=eq.${encodeURIComponent(id)}`, { method: "DELETE" });
      return reply({ ok: true });
    }
    if (route === "admin/reservation-check-in-preview" && method === "POST") {
      const input = await body(req);
      const payload = cleanText(input.qrPayload, 500);
      const verified = await verifyReservationQr(payload);
      if (!verified) return fail("رمز QR غير صالح أو منتهي الصلاحية", 401);
      const rows = await db(`city_food_reservations?select=*,city_food_restaurant_tables(table_code,display_name),city_food_reservation_items(id,product_name,quantity,line_total)&id=eq.${encodeURIComponent(verified.id)}&limit=1`);
      const reservation = rows[0];
      if (!reservation || reservation.status !== "confirmed" || reservation.qr_used_at || !reservation.qr_token_hash || await sha256(payload) !== reservation.qr_token_hash) return fail("الحجز غير صالح أو سبق تسجيل حضوره", 409);
      const now = Date.now();
      const starts = new Date(reservation.starts_at).getTime();
      const ends = new Date(reservation.ends_at).getTime();
      const canCheckIn = now >= starts - 2 * 60 * 60 * 1000 && now <= ends + 2 * 60 * 60 * 1000;
      return reply({
        canCheckIn,
        reason: canCheckIn ? null : "رمز الحضور خارج وقت الحجز",
        reservation: {
          ...reservation,
          items: reservation.city_food_reservation_items || [],
        },
      });
    }

    if (route === "admin/reservation-check-in" && method === "POST") {
      const input = await body(req);
      const payload = cleanText(input.qrPayload, 500);
      const verified = await verifyReservationQr(payload);
      if (!verified) return fail("رمز QR غير صالح أو منتهي الصلاحية", 401);
      const rows = await db(`city_food_reservations?select=id,status,starts_at,ends_at,qr_token_hash,qr_used_at&id=eq.${verified.id}&limit=1`);
      const reservation = rows[0];
      if (!reservation || reservation.status !== "confirmed" || reservation.qr_used_at || !reservation.qr_token_hash || await sha256(payload) !== reservation.qr_token_hash) return fail("الحجز غير صالح أو سبق تسجيل حضوره", 409);
      const now = Date.now();
      const starts = new Date(reservation.starts_at).getTime();
      const ends = new Date(reservation.ends_at).getTime();
      if (now < starts - 2 * 60 * 60 * 1000 || now > ends + 2 * 60 * 60 * 1000) return fail("رمز الحضور خارج وقت الحجز", 409);
      const actor = await authenticatedUser(req);
      await db(`city_food_reservations?id=eq.${verified.id}`, { method: "PATCH", body: JSON.stringify({ status: "checked_in", qr_used_at: new Date().toISOString(), checked_in_by: actor?.id || null, updated_at: new Date().toISOString() }) });
      await db("city_food_reservation_events", { method: "POST", body: JSON.stringify([{ reservation_id: verified.id, previous_status: "confirmed", new_status: "checked_in", actor_user_id: actor?.id || null, note: "تم تأكيد حضور الزبون عبر QR" }]) });
      return reply({ ok: true, checkedIn: true, reservationId: verified.id });
    }

    if (route === "storefront-config" && method === "GET") {
      const config = await settings();
      const trial = config.trial_mode && typeof config.trial_mode === "object" ? config.trial_mode : {};
      return reply({
        restaurantName: "مطعمكم",
        restaurantAddress: String(config.address || "مدينة بسماية"),
        openingHours: String(config.opening_hours || ""),
        logoUrl: String(config.logo_url || ""),
        trialMode: trial.enabled === true,
        syntheticDataOnly: trial.synthetic_data_only === true,
        deliveryFee: Number(config.delivery_fee_iqd || 0),
        freeDeliveryThreshold: Number(config.free_delivery_threshold_iqd || 0),
      });
    }
    if (route === "delivery-areas" && method === "GET") {
      const areas = await db("city_food_delivery_areas?select=id,name_ar,city_section,delivery_fee,minimum_order,estimated_minutes&is_active=eq.true&order=sort_order.asc,id.asc");
      return reply({ areas: areas || [] });
    }
    if (route === "orders" && method === "POST") {
      const input = await body(req);
      const customerName = cleanText(input.customerName, 100);
      const customerPhone = cleanText(input.customerPhone, 30);
      const address = input.address || {};
      const buildingLetter = cleanText(address.buildingLetter, 8);
      const buildingNumber = cleanText(address.buildingNumber, 20);
      const apartmentNumber = cleanText(address.apartmentNumber, 20);
      const items = Array.isArray(input.items) ? input.items.slice(0, 30) : [];
      if (customerName.length < 2 || customerPhone.length < 7 || !buildingNumber || !apartmentNumber || !items.length) return fail("يرجى إكمال بيانات الطلب والعنوان");
      const ids = [...new Set(items.map((x: any) => cleanText(x.productId, 80)).filter(Boolean))];
      const products = await getProducts(ids);
      if (products.length !== ids.length) return fail("بعض المنتجات لم تعد متاحة");
      const productMap = new Map(products.map((p: any) => [p.id, p]));
      let subtotal = 0;
      const normalized = [];
      for (const item of items) {
        const product: any = productMap.get(cleanText(item.productId, 80));
        const quantity = Math.max(1, Math.min(20, Math.floor(Number(item.quantity) || 1)));
        const size = item.size === "large" ? "large" : "regular";
        if (!product || product.is_available !== true) return fail("أحد المنتجات غير متاح حالياً");
        const price = Number(size === "large" && product.large_price_iqd != null ? product.large_price_iqd : (product.price_iqd ?? product.base_price));
        if (!Number.isSafeInteger(price) || price < 0) return fail("سعر أحد المنتجات غير صالح", 409);
        subtotal += price * quantity;
        normalized.push({ product_id: product.id, product_name: product.name_ar, unit_price: price, quantity, selected_options: [{ size }], line_total: price * quantity });
      }
      const areaId = cleanText(address.deliveryAreaId, 80);
      const areaRows = await db("city_food_delivery_areas?select=id,name_ar,city_section,delivery_fee,minimum_order&is_active=eq.true&order=sort_order.asc,id.asc");
      const area = areaRows.find((x: any) => x.id === areaId) || (!areaId ? areaRows[0] : null);
      if (!area) return fail("منطقة التوصيل غير متاحة", 422);
      const appSettings = await settings();
      const freeDeliveryThreshold = Number(appSettings.free_delivery_threshold_iqd || 0);
      const deliveryFee = freeDeliveryThreshold > 0 && subtotal >= freeDeliveryThreshold ? 0 : Number(area.delivery_fee);
      const minimumOrder = Number(area.minimum_order || 0);
      if (!Number.isSafeInteger(deliveryFee) || deliveryFee < 0 || !Number.isSafeInteger(minimumOrder) || minimumOrder < 0) return fail("إعدادات المنطقة غير صالحة", 503);
      if (subtotal < minimumOrder) return fail(`الحد الأدنى للطلب في ${area.name_ar} هو ${minimumOrder.toLocaleString("en-US")} د.ع`, 422);
      const token = randomToken();
      const created = await db("rpc/city_food_create_order", {
        method: "POST",
        body: JSON.stringify({
          p_customer_name: customerName,
          p_customer_phone: customerPhone,
          p_building_letter: buildingLetter,
          p_building_number: buildingNumber,
          p_apartment_number: apartmentNumber,
          p_customer_note: cleanText(input.note, 500),
          p_subtotal: subtotal,
          p_delivery_fee: deliveryFee,
          p_items: normalized.map((item) => ({
            product_id: item.product_id,
            product_name: item.product_name,
            unit_price: item.unit_price,
            quantity: item.quantity,
            selected_options: item.selected_options,
            line_total: item.line_total
          })),
          p_tracking_token_hash: await sha256(token)
        })
      });
      const order = Array.isArray(created) ? created[0] : created;
      // Authentication lookup is optional after commit (guest checkout is supported).
      // A transient Auth API failure must not hide a successfully-created order.
      let customer: any = null;
      try { customer = await authenticatedUser(req); }
      catch (error) { console.warn("customer lookup skipped after successful order commit", order.order_number, error); }
      // The order is already committed by the RPC. Follow-up metadata and notifications
      // must never turn a successful order creation into a checkout failure.
      try {
        await db(`city_food_orders?id=eq.${order.order_id}`, { method: "PATCH", body: JSON.stringify({ delivery_area_id: area.id, ...(customer?.id ? { customer_id: customer.id } : {}), address_text: [area.name_ar, cleanText(address.addressText,240), buildingLetter, buildingNumber, apartmentNumber, address.latitude && address.longitude ? "https://www.openstreetmap.org/?mlat=" + Number(address.latitude) + "&mlon=" + Number(address.longitude) : ""].filter(Boolean).join(" / ") }) });
      } catch (error) { console.error("order post-commit address update failed", order.order_number, error); }
      if (customer?.id) {
        try {
          await db("city_food_customer_profiles?on_conflict=user_id", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify([{ user_id: customer.id, full_name: customerName, phone: customerPhone }]) });
        } catch (error) { console.warn("customer profile sync skipped after order creation", order.order_number, error); }
      }
      try {
        await db("city_food_order_status_events", { method: "POST", body: JSON.stringify([{ order_id: order.order_id, previous_status: null, new_status: "pending", reason: "تم استلام الطلب" }]) });
      } catch (error) { console.error("order status event creation failed", order.order_number, error); }
      try {
        await db("city_food_notifications", { method: "POST", body: JSON.stringify([{ order_id: order.order_id, event_key: "order_placed", title_ar: "طلب جديد", body_ar: "تم استلام طلب جديد رقم " + order.order_number }]) });
      } catch (error) { console.error("admin order notification creation failed", order.order_number, error); }
      // Push is an optional side effect. The order RPC has already committed;
      // a push provider outage must never make checkout report that the order failed.
      try {
        await dispatchPush("order_placed", Number(order.order_number), "admin");
      } catch (error) {
        console.warn("order push dispatch skipped after successful order commit", order.order_number, error);
      }
      return reply({ ok: true, orderNumber: order.order_number, trackingToken: token, total: Number(order.total) }, 201);    }
    if (route === "track" && method === "POST") {
      const input = await body(req);
      const orderNumber = Number(input.orderNumber ?? input.order_number);
      const token = cleanText(input.trackingToken ?? input.tracking_token, 200);
      if (!Number.isSafeInteger(orderNumber) || !token) return fail("بيانات التتبع غير صالحة", 401);
      const hash = await sha256(token);
      const rows = await db(`city_food_orders?select=*&order_number=eq.${orderNumber}&limit=1`);
      const order = rows[0];
      if (!order) return fail("لم يتم العثور على الطلب", 404);
      const verified = await db(`city_food_order_tracking?select=order_id&order_id=eq.${order.id}&token_hash=eq.${hash}&limit=1`);
      if (!verified.length) return fail("رمز التتبع غير صحيح", 401);
      const items = await db(`city_food_order_items?select=product_name,quantity,line_total&order_id=eq.${order.id}`);
      const events = await db(`city_food_order_status_events?select=previous_status,new_status,reason,created_at&order_id=eq.${order.id}&order=created_at.asc`);
      return reply({ order: { order_number: order.order_number, status: order.status, total_iqd: order.total, admin_note: order.admin_note }, items: items.map((x: any) => ({ product_name_ar: x.product_name, quantity: x.quantity, line_total_iqd: x.line_total })), events, notifications: events.map((e: any) => ({ title_ar: "تحديث حالة الطلب", body_ar: e.reason || e.new_status, created_at: e.created_at })) });
    }
    if (route === "respond-modification" && method === "POST") {
      const input = await body(req);
      const orderNumber = Number(input.orderNumber ?? input.order_number);
      const token = cleanText(input.trackingToken ?? input.tracking_token, 200);
      if (!Number.isSafeInteger(orderNumber) || !token || typeof input.approve !== "boolean") return fail("بيانات الرد غير صالحة", 400);
      const orders = await db(`city_food_orders?select=id,status,subtotal,delivery_fee,total&order_number=eq.${orderNumber}&limit=1`);
      const order = orders[0];
      if (!order) return fail("الطلب غير موجود", 404);
      const hash = await sha256(token);
      const verified = await db(`city_food_order_tracking?select=order_id&order_id=eq.${order.id}&token_hash=eq.${hash}&limit=1`);
      if (!verified.length) return fail("رمز التتبع غير صحيح", 401);
      const revisions = await db(`city_food_order_revisions?select=*&order_id=eq.${order.id}&status=eq.pending&order=created_at.desc&limit=1`);
      const revision = revisions[0];
      if (!revision || order.status !== "modified") return fail("لا يوجد تعديل ينتظر الرد", 409);
      const nextStatus = input.approve ? "confirmed" : (revision.previous_status || "confirmed");
      if (input.approve) {
        await db(`city_food_order_items?order_id=eq.${order.id}`, { method: "DELETE" });
        const proposed = Array.isArray(revision.proposed_items) ? revision.proposed_items : [];
        if (proposed.length) await db("city_food_order_items", { method: "POST", body: JSON.stringify(proposed.map((x: any) => ({ order_id: order.id, product_id: x.product_id, product_name: x.product_name, unit_price: x.unit_price, quantity: x.quantity, selected_options: x.selected_options || [], line_total: x.line_total }))) });
        const subtotal = proposed.reduce((sum: number, x: any) => sum + Number(x.line_total || 0), 0);
        await db(`city_food_orders?id=eq.${order.id}`, { method: "PATCH", body: JSON.stringify({ subtotal, total: subtotal + Number(order.delivery_fee || 0), status: nextStatus, updated_at: new Date().toISOString() }) });
      } else {
        await db(`city_food_orders?id=eq.${order.id}`, { method: "PATCH", body: JSON.stringify({ status: nextStatus, updated_at: new Date().toISOString() }) });
      }
      await db(`city_food_order_revisions?id=eq.${revision.id}`, { method: "PATCH", body: JSON.stringify({ status: input.approve ? "approved" : "rejected", responded_at: new Date().toISOString() }) });
      await db("city_food_order_status_events", { method: "POST", body: JSON.stringify([{ order_id: order.id, previous_status: "modified", new_status: nextStatus, reason: input.approve ? "Customer approved proposed change" : "Customer rejected proposed change" }]) });
      return reply({ ok: true, status: nextStatus });
    }

    if (route === "admin/orders" && method === "GET") {
      const rows = await db("city_food_orders?select=*,city_food_order_items(product_name,quantity,line_total)&order=created_at.desc&limit=100");
      return reply({ orders: rows.map((o: any) => ({ ...o, total_iqd: o.total, customer_note: o.customer_note || o.notes, order_items: (o.city_food_order_items || []).map((i: any) => ({ product_name_ar: i.product_name, quantity: i.quantity, line_total_iqd: i.line_total })) })) });
    }
    if (route === "admin/orders" && method === "PATCH") {
      const input = await body(req);
      const id = cleanText(input.id ?? input.orderId, 80);
      const status = cleanText(input.status, 40);
      const paymentStatus = cleanText(input.payment_status, 20);
      const allowed = ["confirmed", "modified", "preparing", "out_for_delivery", "delivered", "rejected", "cancelled"];
      const allowedPayment = ["paid", "unpaid", "refunded"];
      if (!id || (!allowed.includes(status) && !allowedPayment.includes(paymentStatus))) return fail("تحديث الطلب غير صالح");
      const old = await db(`city_food_orders?select=id,status&id=eq.${id}&limit=1`);
      if (!old.length) return fail("الطلب غير موجود", 404);
      if (status === "modified") {
        const modification = input.modification || {};
        const requested = Array.isArray(modification.items) ? modification.items.slice(0, 30) : [];
        if (!requested.length) return fail("أضف صنفاً واحداً على الأقل للتعديل");
        const ids = [...new Set(requested.map((x: any) => cleanText(x.productId, 80)).filter(Boolean))];
        const products = await getProducts(ids);
        if (products.length !== ids.length) return fail("أحد الأصناف غير موجود");
        const map = new Map(products.map((p: any) => [p.id, p]));
        const proposed = [];
        for (const item of requested) {
          const product: any = map.get(cleanText(item.productId, 80));
          const quantity = Math.max(1, Math.min(30, Math.floor(Number(item.quantity) || 1)));
          const size = item.size === "large" ? "large" : "regular";
          if (!product || product.is_available !== true) return fail("أحد الأصناف غير متاح");
          const unit = Number(size === "large" && product.large_price_iqd != null ? product.large_price_iqd : (product.price_iqd ?? product.base_price));
          if (!Number.isSafeInteger(unit) || unit < 0) return fail("سعر غير صالح");
          proposed.push({ product_id: product.id, product_name: product.name_ar, unit_price: unit, quantity, selected_options: [{ size }], line_total: unit * quantity });
        }
        const subtotal = proposed.reduce((sum: number, x: any) => sum + x.line_total, 0);
        const orderRows = await db(`city_food_orders?select=delivery_fee&id=eq.${id}&limit=1`);
        if (!orderRows.length) return fail("الطلب غير موجود", 404);
        const total = subtotal + Number(orderRows[0].delivery_fee || 0);
        await db("city_food_order_revisions", { method: "POST", body: JSON.stringify([{ order_id: id, proposed_items: proposed, proposed_total: total, previous_status: old[0].status, note: cleanText(input.note ?? input.adminNote, 300), status: "pending" }]) });
      }
      const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (allowed.includes(status)) {
        patch.status = status;
        patch.admin_note = cleanText(input.adminNote ?? input.note, 300);
      }
      if (allowedPayment.includes(paymentStatus)) patch.payment_status = paymentStatus;
      await db(`city_food_orders?id=eq.${id}`, { method: "PATCH", body: JSON.stringify(patch) });
      if (allowed.includes(status)) {
        await db("city_food_order_status_events", { method: "POST", body: JSON.stringify([{ order_id: id, previous_status: old[0].status, new_status: status, reason: cleanText(input.adminNote ?? input.note, 300) || "Admin action" }]) });
        await db("city_food_notifications", { method: "POST", body: JSON.stringify([{ order_id: id, event_key: "order_" + status, title_ar: "تحديث حالة الطلب", body_ar: cleanText(input.adminNote ?? input.note, 300) || ("تم تحديث حالة الطلب إلى " + status) }]) });
        const customerRows = await db(`city_food_orders?select=customer_id,order_number&id=eq.${encodeURIComponent(id)}&limit=1`);
        const customerId = customerRows[0]?.customer_id;
        if (customerId) await dispatchPush("order_" + status, Number(customerRows[0].order_number), "customer", customerId, status);
      }
      return reply({ ok: true });
    }
    if (route === "admin/stats" && method === "GET") {
      const rows = await db("city_food_orders?select=status,total,created_at");
      const today = baghdadDateKey();
      const todays = rows.filter((x: any) => baghdadDateKey(new Date(x.created_at)) === today);
      return reply({
        totalOrders: rows.length,
        todayOrders: todays.length,
        pending: rows.filter((x: any) => x.status === "pending").length,
        todayRevenue: todays.filter((x: any) => x.status === "delivered").reduce((sum: number, x: any) => sum + Number(x.total), 0)
      });
    }

    if (route === "admin/finance" && method === "GET") {
      const today = baghdadDateKey();
      const monthStart = `${today.slice(0, 7)}-01`;
      const from = url.searchParams.get("from") || monthStart;
      const to = url.searchParams.get("to") || today;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || from > to) return fail("نطاق التاريخ غير صالح");
      const [allOrders, expenses] = await Promise.all([
        db("city_food_orders?select=id,order_number,customer_name,customer_phone,address_text,building_letter,building_number,apartment_number,customer_note,admin_note,status,subtotal,delivery_fee,discount,total,created_at,payment_status,payment_method,source"),
        db(`city_food_expenses?select=id,amount_iqd,category,description,expense_date,payment_method,created_at&expense_date=gte.${from}&expense_date=lte.${to}&order=expense_date.desc,created_at.desc`)
      ]);
      const inRange = (order: any) => { const day = baghdadDateKey(new Date(order.created_at)); return day >= from && day <= to; };
      const orders = (allOrders || []).filter(inRange).sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      const orderIds = orders.map((order: any) => order.id);
      const itemFilter = orderIds.map((id: string) => `"${id}"`).join(",");
      const itemRows = orderIds.length
        ? await db(`city_food_order_items?select=id,order_id,product_name,unit_price,quantity,selected_options,line_total&order_id=in.(${encodeURIComponent(itemFilter)})&order=created_at.asc`)
        : [];
      const itemsByOrder = new Map<string, any[]>();
      for (const item of itemRows || []) itemsByOrder.set(item.order_id, [...(itemsByOrder.get(item.order_id) || []), item]);
      const detailedOrders = orders.map((order: any) => ({ ...order, items: itemsByOrder.get(order.id) || [] }));
      const delivered = orders.filter((order: any) => order.status === "delivered");
      const paid = orders.filter((order: any) => order.payment_status === "paid");
      const unpaid = orders.filter((order: any) => order.payment_status === "unpaid");
      const refunded = orders.filter((order: any) => order.payment_status === "refunded");
      const sumOrders = (rows: any[]) => rows.reduce((sum: number, order: any) => sum + Number(order.total || 0), 0);
      const deliveredRevenue = sumOrders(delivered);
      const paidRevenue = sumOrders(paid);
      const unpaidRevenue = sumOrders(unpaid);
      const refundedRevenue = sumOrders(refunded);
      const outstandingRevenue = sumOrders(delivered.filter((order: any) => order.payment_status === "unpaid"));
      const expenseTotal = (expenses || []).reduce((sum: number, expense: any) => sum + Number(expense.amount_iqd || 0), 0);
      return reply({ from, to, totalOrders: orders.length, totalOrderValue: sumOrders(orders), paidOrders: paid.length, paidRevenue, unpaidOrders: unpaid.length, unpaidRevenue, refundedOrders: refunded.length, refundedRevenue, deliveredOrders: delivered.length, deliveredRevenue, outstandingRevenue, expenseTotal, operatingBalance: paidRevenue - refundedRevenue - expenseTotal, orders: detailedOrders, expenses: expenses || [] });
    }
    if (route === "admin/finance" && method === "POST") {
      const input = await body(req);
      const amount = Math.floor(Number(input.amount_iqd));
      const category = cleanText(input.category, 80);
      const description = cleanText(input.description, 500);
      const expenseDate = cleanText(input.expense_date, 10);
      const paymentMethod = cleanText(input.payment_method, 30) || "cash";
      if (!Number.isSafeInteger(amount) || amount <= 0) return fail("قيمة المصروف يجب أن تكون رقماً موجباً");
      if (!category) return fail("تصنيف المصروف مطلوب");
      if (expenseDate && !/^\d{4}-\d{2}-\d{2}$/.test(expenseDate)) return fail("تاريخ المصروف غير صالح");
      const rows = await db("city_food_expenses", { method: "POST", body: JSON.stringify([{ amount_iqd: amount, category, description, expense_date: expenseDate || baghdadDateKey(), payment_method: paymentMethod }]) });
      return reply({ ok: true, expense: rows?.[0] || null }, 201);
    }
    if (route === "admin/finance" && method === "DELETE") {
      const input = await body(req);
      const id = cleanText(input.id, 80);
      if (!id) return fail("معرّف المصروف مطلوب");
      await db(`city_food_expenses?id=eq.${encodeURIComponent(id)}`, { method: "DELETE" });
      return reply({ ok: true });
    }

    if (route === "admin/finance" && method === "GET") {
      const today = baghdadDateKey();
      const monthStart = `${today.slice(0, 7)}-01`;
      const from = url.searchParams.get("from") || monthStart;
      const to = url.searchParams.get("to") || today;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || from > to) return fail("نطاق التاريخ غير صالح");
      const [orders, expenses] = await Promise.all([
        db("city_food_orders?select=status,total,created_at,payment_status"),
        db(`city_food_expenses?select=id,amount_iqd,category,description,expense_date,payment_method,created_at&expense_date=gte.${from}&expense_date=lte.${to}&order=expense_date.desc,created_at.desc`)
      ]);
      const inRange = (order: any) => { const day = baghdadDateKey(new Date(order.created_at)); return day >= from && day <= to; };
      const delivered = (orders || []).filter((order: any) => inRange(order) && order.status === "delivered");
      const deliveredRevenue = delivered.reduce((sum: number, order: any) => sum + Number(order.total || 0), 0);
      const paidRevenue = delivered.filter((order: any) => order.payment_status === "paid").reduce((sum: number, order: any) => sum + Number(order.total || 0), 0);
      const outstandingRevenue = deliveredRevenue - paidRevenue;
      const expenseTotal = (expenses || []).reduce((sum: number, expense: any) => sum + Number(expense.amount_iqd || 0), 0);
      return reply({ from, to, deliveredOrders: delivered.length, deliveredRevenue, paidRevenue, outstandingRevenue, expenseTotal, operatingBalance: deliveredRevenue - expenseTotal, expenses: expenses || [] });
    }
    if (route === "admin/finance" && method === "POST") {
      const input = await body(req);
      const amount = Math.floor(Number(input.amount_iqd));
      const category = cleanText(input.category, 80);
      const description = cleanText(input.description, 500);
      const expenseDate = cleanText(input.expense_date, 10);
      const paymentMethod = cleanText(input.payment_method, 30) || "cash";
      if (!Number.isSafeInteger(amount) || amount <= 0) return fail("قيمة المصروف يجب أن تكون رقماً موجباً");
      if (!category) return fail("تصنيف المصروف مطلوب");
      if (expenseDate && !/^\d{4}-\d{2}-\d{2}$/.test(expenseDate)) return fail("تاريخ المصروف غير صالح");
      const rows = await db("city_food_expenses", { method: "POST", body: JSON.stringify([{ amount_iqd: amount, category, description, expense_date: expenseDate || baghdadDateKey(), payment_method: paymentMethod }]) });
      return reply({ ok: true, expense: rows?.[0] || null }, 201);
    }
    if (route === "admin/finance" && method === "DELETE") {
      const input = await body(req);
      const id = cleanText(input.id, 80);
      if (!id) return fail("معرّف المصروف مطلوب");
      await db(`city_food_expenses?id=eq.${encodeURIComponent(id)}`, { method: "DELETE" });
      return reply({ ok: true });
    }
    if (route === "admin/products" && method === "DELETE") {
      const input = await body(req);
      const id = cleanText(input.id, 80);
      if (!id) return fail("معرّف المنتج مطلوب");
      await db(`city_food_products?id=eq.${id}`, { method: "DELETE" });
      return reply({ ok: true });
    }
    if (route === "admin/products" && method === "GET") {
      const rows = await db("city_food_products?select=*&order=sort_order.asc,id.asc");
      return reply({ products: rows });
    }
    if (route === "admin/products" && ["POST", "PATCH"].includes(method)) {
      const input = await body(req);
      const record: any = {
        name_ar: cleanText(input.name_ar ?? input.name, 120),
        description_ar: cleanText(input.description_ar ?? input.description, 500),
        price_iqd: Math.max(0, Math.floor(Number(input.price_iqd ?? input.price) || 0)),
        base_price: Math.max(0, Number(input.price_iqd ?? input.price) || 0),
        large_price_iqd: input.large_price_iqd == null ? null : Math.max(0, Math.floor(Number(input.large_price_iqd) || 0)),
        is_available: input.is_available !== false,
        image_path: cleanText(input.image_path ?? input.imageUrl, 500) || null,
        sort_order: Math.max(0, Math.floor(Number(input.sort_order) || 0)),
        category_id: cleanText(input.category_id, 80) || null,
      };
      if (!record.name_ar) return fail("اسم المنتج مطلوب");
      if (method === "POST") await db("city_food_products", { method: "POST", body: JSON.stringify([record]) });
      else {
        const id = cleanText(input.id, 80); if (!id) return fail("معرّف المنتج مطلوب");
        await db(`city_food_products?id=eq.${id}`, { method: "PATCH", body: JSON.stringify(record) });
      }
      return reply({ ok: true });
    }
    if (route === "admin/categories" && method === "DELETE") {
      const input = await body(req);
      const id = cleanText(input.id, 80);
      if (!id) return fail("معرّف التصنيف مطلوب");
      await db(`city_food_categories?id=eq.${id}`, { method: "DELETE" });
      return reply({ ok: true });
    }
    if (route === "admin/categories" && method === "GET") return reply({ categories: await db("city_food_categories?select=*&order=sort_order.asc,id.asc") });
    if (route === "admin/categories" && ["POST", "PATCH"].includes(method)) {
      const input = await body(req);
      const slug = cleanText(input.slug, 80).toLowerCase();
      const record = { name_ar: cleanText(input.name_ar ?? input.name, 100), icon_emoji: cleanText(input.icon_emoji, 16) || "🍽️", slug, sort_order: Math.max(0, Math.floor(Number(input.sort_order) || 0)), is_active: input.is_active !== false };
      if (!record.name_ar) return fail("اسم التصنيف مطلوب");
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(record.slug)) return fail("المعرّف يجب أن يتكون من أحرف إنجليزية صغيرة وأرقام وشرطات وسطية فقط");
      const id = method === "PATCH" ? cleanText(input.id, 80) : "";
      if (method === "PATCH" && !id) return fail("معرّف التصنيف مطلوب");
      const duplicate = await db(`city_food_categories?select=id&slug=eq.${encodeURIComponent(record.slug)}&limit=2`);
      if ((duplicate || []).some((row: any) => row.id !== id)) return fail("هذا المعرّف مستخدم لقسم آخر", 409);
      if (method === "POST") await db("city_food_categories", { method: "POST", body: JSON.stringify([record]) });
      else await db(`city_food_categories?id=eq.${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(record) });
      return reply({ ok: true });
    }
    if (route === "admin/delivery-areas" && method === "GET") {
      return reply({ areas: await db("city_food_delivery_areas?select=*&order=sort_order.asc,id.asc") });
    }
    if (route === "admin/delivery-areas" && ["POST", "PATCH"].includes(method)) {
      const input = await body(req);
      const record = {
        name_ar: cleanText(input.name_ar, 120),
        city_section: cleanText(input.city_section, 120),
        delivery_fee: Math.max(0, Math.floor(Number(input.delivery_fee) || 0)),
        minimum_order: Math.max(0, Math.floor(Number(input.minimum_order) || 0)),
        estimated_minutes: Math.max(1, Math.min(240, Math.floor(Number(input.estimated_minutes) || 30))),
        is_active: input.is_active !== false,
        sort_order: Math.floor(Number(input.sort_order) || 0),
        updated_at: new Date().toISOString()
      };
      if (!record.name_ar) return fail("اسم المنطقة مطلوب");
      if (method === "POST") await db("city_food_delivery_areas", { method: "POST", body: JSON.stringify([record]) });
      else {
        const id = cleanText(input.id, 80);
        if (!id) return fail("معرّف المنطقة مطلوب");
        await db(`city_food_delivery_areas?id=eq.${id}`, { method: "PATCH", body: JSON.stringify(record) });
      }
      return reply({ ok: true });
    }
    if (route === "admin/delivery-areas" && method === "DELETE") {
      const input = await body(req);
      const id = cleanText(input.id, 80);
      if (!id) return fail("معرّف المنطقة مطلوب");
      await db(`city_food_delivery_areas?id=eq.${id}`, { method: "DELETE" });
      return reply({ ok: true });
    }
    if (route === "admin/settings" && method === "GET") {
      const rows = await db("city_food_settings?select=key,value");
      const config = Object.fromEntries((rows || []).map((r: any) => [r.key, r.value]));
      const defaults = ["order_placed", "order_confirmed", "order_rejected", "order_preparing", "order_out_for_delivery", "order_delivered"];
      const prefs = config.notification_preferences || {};
      const notifications = defaults.map((event_key) => ({ event_key, customer_enabled: prefs[event_key]?.customer_enabled !== false, admin_enabled: prefs[event_key]?.admin_enabled !== false, channel_in_app: prefs[event_key]?.channel_in_app !== false }));
      return reply({ settings: rows || [], notifications });
    }
    if (route === "admin/settings" && method === "PATCH") {
      const input = await body(req);
      for (const [key, value] of Object.entries(input)) {
        await db("city_food_settings?on_conflict=key", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify([{ key, value }]) });
      }
      return reply({ ok: true });
    }
    if (route === "admin/notifications" && method === "GET") return reply({ notifications: await db("city_food_notifications?select=*&order=created_at.desc&limit=100"), settings: await settings() });
    if (route === "admin/notifications" && method === "PATCH") {
      const input = await body(req);
      const eventKey = cleanText(input.eventKey, 100);
      const field = ["customer_enabled", "admin_enabled", "channel_in_app"].find((x) => Object.prototype.hasOwnProperty.call(input, x));
      if (!eventKey || !field || typeof input[field] !== "boolean") return fail("إعداد الإشعار غير صالح");
      const current = await settings();
      const prefs = current.notification_preferences && typeof current.notification_preferences === "object" ? current.notification_preferences : {};
      prefs[eventKey] = { ...(prefs[eventKey] || {}), [field]: input[field] };
      await db("city_food_settings?on_conflict=key", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify([{ key: "notification_preferences", value: prefs }]) });
      return reply({ ok: true });
    }
    if (route === "admin/notification-read" && method === "PATCH") {
      const input = await body(req);
      const id = cleanText(input.id, 80);
      if (!id) return fail("معرّف الإشعار مطلوب");
      await db(`city_food_notifications?id=eq.${id}`, { method: "PATCH", body: JSON.stringify({ is_read: true }) });
      return reply({ ok: true });
    }
    return fail("المسار غير مدعوم", 404);
  } catch (error) {
    console.error("city-food-api", error);
    return fail("تعذر إكمال العملية حالياً", 500);
  }
});
