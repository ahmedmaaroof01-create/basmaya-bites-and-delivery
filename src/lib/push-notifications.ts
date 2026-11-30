import { supabase } from "@/integrations/supabase/client";

const PUBLIC_VAPID_KEY = import.meta.env["VITE_WEB_PUSH_PUBLIC_KEY"] as string | undefined;
const SUPABASE_URL = import.meta.env["VITE_SUPABASE_URL"] as string | undefined;
const SUPABASE_PUBLISHABLE_KEY = (import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] || import.meta.env["VITE_SUPABASE_ANON_KEY"]) as string | undefined;

function applicationServerKey(value: string): Uint8Array {
  const padding = "=".repeat((4 - value.length % 4) % 4);
  const raw = atob((value + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (character) => character.charCodeAt(0));
}

async function saveSubscription(method: "POST" | "DELETE", subscription: PushSubscription) {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("سجّل الدخول أولاً لتفعيل إشعارات الطلبات");
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) throw new Error("إعدادات الاتصال بالخادم غير مكتملة");
  const response = await fetch(`${SUPABASE_URL.endsWith("/") ? SUPABASE_URL.slice(0, -1) : SUPABASE_URL}/functions/v1/push-subscriptions`, {
    method,
    headers: { apikey: SUPABASE_PUBLISHABLE_KEY, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(method === "POST" ? subscription.toJSON() : { endpoint: subscription.endpoint }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result?.error || "تعذر تحديث اشتراك الإشعارات");
}

export function isPushConfigured() {
  return Boolean(PUBLIC_VAPID_KEY?.trim());
}

export function isPushSupported() {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

export async function enableOrderPushNotifications() {
  if (!isPushSupported()) throw new Error("هذا المتصفح لا يدعم إشعارات الويب");
  if (!PUBLIC_VAPID_KEY) throw new Error("لم يتم إعداد مفتاح إشعارات VAPID العام بعد");
  const permission = await Notification.requestPermission();
  if (permission !== "granted") throw new Error("لم يتم منح إذن الإشعارات");
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription() || await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: applicationServerKey(PUBLIC_VAPID_KEY) });
  await saveSubscription("POST", subscription);
  return subscription;
}

export async function disableOrderPushNotifications() {
  if (!isPushSupported()) return;
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription();
  if (!subscription) return;
  await saveSubscription("DELETE", subscription);
  await subscription.unsubscribe();
}
