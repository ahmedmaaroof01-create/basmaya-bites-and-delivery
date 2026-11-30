import webpush from "npm:web-push@3.6.7";
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const SUPABASE_URL = (Deno.env.get("SUPABASE_URL") || "").replace(/\/$/, "");
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const VAPID_PUBLIC_KEY = Deno.env.get("WEB_PUSH_VAPID_PUBLIC_KEY") || "";
const VAPID_PRIVATE_KEY = Deno.env.get("WEB_PUSH_VAPID_PRIVATE_KEY") || "";
const VAPID_SUBJECT = Deno.env.get("WEB_PUSH_VAPID_SUBJECT") || "";
const headers = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" };

function reply(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers });
}

async function db(path: string, init: RequestInit = {}) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
      ...(init.headers || {}),
    },
  });
  const raw = await response.text();
  let value: any = null;
  try { value = raw ? JSON.parse(raw) : null; } catch { value = raw; }
  if (!response.ok) throw new Error("Push dispatch database request failed");
  return value;
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);
  if (!SUPABASE_URL || !SERVICE_KEY) return reply({ error: "Server configuration missing" }, 503);
  const auth = req.headers.get("authorization") || "";
  const supplied = auth.replace(/^Bearer\s+/i, "");
  if (!supplied || supplied !== SERVICE_KEY) return reply({ error: "Unauthorized" }, 401);

  // Push is deliberately a no-op until an operator configures VAPID secrets.
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY || !VAPID_SUBJECT) return reply({ ok: true, sent: 0, skipped: "vapid_not_configured" });

  try {
    const input = await req.json();
    const eventKey = String(input?.eventKey || "").slice(0, 100);
    const audience = input?.audience;
    const orderNumber = Number(input?.orderNumber);
    const userId = typeof input?.userId === "string" ? input.userId : "";
    const status = typeof input?.status === "string" ? input.status.slice(0, 40) : "";
    if (!/^order_[a-z_]+$/.test(eventKey) || !["customer", "admin", "both"].includes(audience) || !Number.isSafeInteger(orderNumber) || orderNumber < 1) {
      return reply({ error: "Invalid push event" }, 400);
    }

    const settings = await db("city_food_settings?select=value&key=eq.notification_preferences&limit=1");
    const preferences = settings?.[0]?.value || {};
    const preference = preferences[eventKey] || {};
    const userIds = new Set<string>();

    if ((audience === "customer" || audience === "both") && userId && preference.customer_enabled !== false) {
      userIds.add(userId);
    }
    if (audience === "admin" || audience === "both") {
      if (preference.admin_enabled !== false) {
        const admins = await db("city_food_admins?select=user_id");
        for (const admin of admins || []) if (admin.user_id) userIds.add(admin.user_id);
      }
    }
    if (!userIds.size) return reply({ ok: true, sent: 0, skipped: "no_recipients" });

    const ids = [...userIds];
    const subscriptions = await db(`city_food_push_subscriptions?select=id,user_id,endpoint,p256dh,auth&user_id=in.(${ids.map(encodeURIComponent).join(",")})`);
    webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);

    const title = eventKey === "order_placed" ? "مطعمكم | طلب جديد" : "مطعمكم | تحديث الطلب";
    const statusLabels: Record<string, string> = { confirmed: "تم تأكيده", modified: "تم تعديله", preparing: "قيد التحضير", out_for_delivery: "خرج للتوصيل", delivered: "تم تسليمه", rejected: "تم رفضه", cancelled: "تم إلغاؤه" };
    const body = eventKey === "order_placed"
      ? `تم استلام طلب جديد رقم ${orderNumber}`
      : `تم تحديث حالة طلبك رقم ${orderNumber}${status && statusLabels[status] ? `: ${statusLabels[status]}` : ""}`;
    const payload = JSON.stringify({ title, body, url: "/" });
    let sent = 0;
    let expired = 0;

    for (const item of subscriptions || []) {
      try {
        await webpush.sendNotification({
          endpoint: item.endpoint,
          keys: { p256dh: item.p256dh, auth: item.auth },
        }, payload, { TTL: 60 * 60 });
        sent++;
      } catch (error) {
        const statusCode = Number((error as any)?.statusCode || 0);
        if (statusCode === 404 || statusCode === 410) {
          await db(`city_food_push_subscriptions?id=eq.${encodeURIComponent(item.id)}`, { method: "DELETE" });
          expired++;
        } else {
          console.warn("Web Push delivery failed", statusCode || "unknown");
        }
      }
    }
    return reply({ ok: true, sent, expired });
  } catch (error) {
    console.error("push-dispatch failed", error);
    return reply({ error: "Push dispatch failed" }, 500);
  }
});
