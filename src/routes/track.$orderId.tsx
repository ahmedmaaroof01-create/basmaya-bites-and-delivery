import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { formatIQD } from "@/lib/pricing";
import { getTrackingToken, trackOrder, loadMyOrders, type TrackingResult } from "@/lib/supabase-api";
import { supabase } from "@/integrations/supabase/client";
import { STATUS_LABELS } from "@/lib/store";

export const Route = createFileRoute("/track/$orderId")({
  head: ({ params }) => ({ meta: [
    { title: `تتبع الطلب ${params.orderId} | مطعمكم` },
    { name: "description", content: "حالة طلبك من مطعمكم." },
    { property: "og:title", content: "حالة الطلب | مطعمكم بسماية" },
    { property: "og:description", content: "متابعة طلبات مطعمكم في بسماية وحالاتها بأمان." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  component: TrackOrder,
});

function TrackOrder() {
  const { orderId } = Route.useParams();
  const [data, setData] = useState<TrackingResult | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    void (async () => {
      // Prefer the customer's persistent device identity; retain token tracking
      // for older guest orders and browsers without anonymous Auth enabled.
      try {
        const { data: session } = await supabase.auth.getSession();
        if (session.session?.access_token) {
          const result = await loadMyOrders();
          const order = result.orders.find((item) => String(item.order_number) === String(orderId));
          if (order) {
            if (active) setData({
              order: { order_number: order.order_number, status: order.status, total_iqd: order.total, admin_note: order.admin_note || undefined },
              items: order.order_items.map((item) => ({ product_name_ar: item.product_name, quantity: item.quantity, line_total_iqd: item.line_total })),
              events: (order.city_food_order_status_events || []).map((event) => ({ ...event, reason: event.reason || "" })),
            });
            return;
          }
        }
      } catch {
        // Fall through to the original private tracking token for legacy guest orders.
      }
      const token = getTrackingToken(orderId);
      if (!token) throw new Error("لم نعثر على الطلب ضمن حساب هذا الجهاز، ولا يوجد رمز تتبع محفوظ للطلبات القديمة.");
      const result = await trackOrder(orderId, token);
      if (active) setData(result);
    })().catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : "تعذر تحميل حالة الطلب");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [orderId]);

  if (loading) return <p className="mx-auto max-w-3xl px-4 py-16 text-center text-muted-foreground">جارٍ تحميل حالة الطلب…</p>;
  if (error || !data) return (
    <div className="mx-auto max-w-lg px-4 py-16 text-center">
      <h1 className="text-xl font-bold">تعذر الوصول إلى الطلب</h1>
      <p className="mt-3 text-sm text-muted-foreground">{error || "الطلب غير متاح"}</p>
      <Button asChild className="mt-6"><Link to="/track">إدخال بيانات التتبع</Link></Button>
    </div>
  );
  const status = data.order.status as keyof typeof STATUS_LABELS;
  return (
    <div className="mx-auto grid max-w-4xl gap-6 px-4 py-10 md:grid-cols-2">
      <section className="rounded-lg border bg-card p-6">
        <div className="text-sm text-muted-foreground">متابعة طلبك</div>
        <h1 className="text-2xl font-extrabold">حالة الطلب الحالية</h1>
        <div className="mt-5 rounded-xl bg-secondary p-4">
          <div className="text-sm text-muted-foreground">الحالة الحالية</div>
          <div className="mt-1 text-lg font-bold">{STATUS_LABELS[status] || status}</div>
          {data.order.admin_note && <p className="mt-2 text-sm">{data.order.admin_note}</p>}
        </div>
        <h2 className="mt-6 font-bold">سجل التحديثات</h2>
        <ol className="mt-3 space-y-3">
          {data.events.map((event, index) => (
            <li key={index} className="border-r-2 border-primary pr-3">
              <div className="font-semibold">{STATUS_LABELS[event.new_status as keyof typeof STATUS_LABELS] || event.new_status}</div>
              <div className="text-xs text-muted-foreground">{new Date(event.created_at).toLocaleString("ar-IQ")}</div>
              {event.reason && <div className="text-sm">{event.reason}</div>}
            </li>
          ))}
        </ol>
      </section>
      <section className="rounded-lg border bg-card p-6">
        <h2 className="font-bold">تفاصيل الطلب</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {data.items.map((item, index) => <li key={index} className="flex justify-between gap-2"><span>{item.quantity}× {item.product_name_ar}</span><span>{formatIQD(Number(item.line_total_iqd))}</span></li>)}
          <li className="flex justify-between border-t pt-3 text-lg font-extrabold"><span>الإجمالي</span><span className="text-primary">{formatIQD(Number(data.order.total_iqd))}</span></li>
        </ul>
        <Button asChild variant="outline" className="mt-6 w-full"><Link to="/">العودة إلى القائمة</Link></Button>
      </section>
    </div>
  );
}
