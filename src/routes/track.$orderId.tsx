import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { formatIQD } from "@/lib/pricing";
import { getTrackingToken, trackOrder, type TrackingResult } from "@/lib/supabase-api";
import { STATUS_LABELS } from "@/lib/store";

export const Route = createFileRoute("/track/$orderId")({
  head: ({ params }) => ({ meta: [
    { title: `تتبع الطلب ${params.orderId} | ستي فود` },
    { name: "description", content: "حالة طلبك من ستي فود." },
    { property: "og:title", content: "حالة الطلب | ستي فود بسماية" },
    { property: "og:description", content: "متابعة طلبات ستي فود في بسماية وحالاتها بأمان." },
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
    const token = getTrackingToken(orderId);
    if (!token) {
      setError("رمز التتبع غير موجود على هذا الجهاز. ارجع إلى صفحة التتبع وأدخل الرمز الذي استلمته عند الطلب.");
      setLoading(false);
      return;
    }
    void trackOrder(orderId, token).then((result) => {
      if (active) setData(result);
    }).catch((reason: unknown) => {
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
        <div className="text-sm text-muted-foreground">رقم الطلب</div>
        <h1 className="text-2xl font-extrabold" dir="ltr">#{data.order.order_number}</h1>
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
