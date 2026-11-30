import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY") || "";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, DELETE, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
};

function reply(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: cors });
}
function fail(message: string, status = 400) { return reply({ error: message }, status); }

async function authenticatedUser(request: Request) {
  const token = request.headers.get("authorization")?.match(/^Bearer\\s+(.+)$/i)?.[1];
  if (!token || !ANON_KEY) return null;
  const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: ANON_KEY, Authorization: `Bearer ${token}` },
  });
  if (!response.ok) return null;
  try { return await response.json(); } catch { return null; }
}

async function database(path: string, init: RequestInit) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=minimal",
      ...(init.headers || {}),
    },
  });
  if (!response.ok) throw new Error("Database operation failed");
  return true;
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (!["POST", "DELETE"].includes(request.method)) return fail("Method not allowed", 405);
  try {
    const user = await authenticatedUser(request);
    if (!user?.id) return fail("يجب تسجيل الدخول لإدارة إشعارات هذا الجهاز", 401);
    const input = await request.json().catch(() => ({}));
    const endpoint = typeof input.endpoint === "string" ? input.endpoint.trim() : "";
    if (!endpoint || endpoint.length > 2048 || !endpoint.startsWith("https://")) return fail("عنوان اشتراك الإشعارات غير صالح", 422);
    const endpointFilter = encodeURIComponent(endpoint);
    if (request.method === "DELETE") {
      await database(`city_food_push_subscriptions?user_id=eq.${encodeURIComponent(user.id)}&endpoint=eq.${endpointFilter}`, { method: "DELETE" });
      return reply({ ok: true, subscribed: false });
    }
    const keys = input.keys && typeof input.keys === "object" ? input.keys : {};
    const p256dh = typeof keys.p256dh === "string" ? keys.p256dh : "";
    const auth = typeof keys.auth === "string" ? keys.auth : "";
    if (p256dh.length < 20 || p256dh.length > 200 || auth.length < 8 || auth.length > 200) return fail("مفاتيح اشتراك الإشعارات غير صالحة", 422);
    const expirationTime = Number.isFinite(input.expirationTime) ? new Date(input.expirationTime).toISOString() : null;
    const userAgent = (request.headers.get("user-agent") || "").slice(0, 300);
    await database("city_food_push_subscriptions?on_conflict=user_id,endpoint", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify([{
        user_id: user.id, endpoint, p256dh, auth, expiration_time: expirationTime, user_agent: userAgent,
        updated_at: new Date().toISOString(), last_seen_at: new Date().toISOString(),
      }]),
    });
    return reply({ ok: true, subscribed: true });
  } catch (error) {
    console.error("push-subscriptions", error);
    return fail("تعذر حفظ اشتراك الإشعارات حالياً", 500);
  }
});
