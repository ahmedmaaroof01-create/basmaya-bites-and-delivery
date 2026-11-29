import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { StatusTimeline } from "@/components/StatusTimeline";
import { formatIQD } from "@/lib/pricing";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/track/$orderId")({
  head: ({ params }) => ({
    meta: [
      { title: `تتبع الطلب ${params.orderId} | ستي فود بسماية` },
      { name: "description", content: "حالة طلبك من ستي فود." },
      { property: "og:title", content: "تتبع الطلب | ستي فود بسماية" },
      { property: "og:description", content: "حالة طلبك من ستي فود." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: TrackOrder,
});

function TrackOrder() {
  const { orderId } = Route.useParams();
  const order = useStore((s) => s.orders.find((o) => o.id === orderId));
  if (!order)
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <h1 className="text-2xl font-bold">لم نجد هذا الطلب</h1>
        <p className="mt-2 text-muted-foreground" dir="ltr">{orderId}</p>
        <Button asChild className="mt-6"><Link to="/track">العودة</Link></Button>
      </div>
    );
  const a = order.address;
  return (
    <div className="mx-auto grid max-w-4xl gap-6 px-4 py-10 md:grid-cols-2">
      <section className="rounded-2xl border bg-card p-6">
        <div className="text-sm text-muted-foreground">رقم الطلب</div>
        <h1 className="text-2xl font-extrabold" dir="ltr">{order.id}</h1>
        {order.status === "cancelled" ? (
          <p className="mt-6 rounded-lg bg-destructive/10 p-4 font-bold text-destructive">تم إلغاء هذا الطلب. للاستفسار اتصل بالمطعم.</p>
        ) : (
          <div className="mt-6"><StatusTimeline order={order} /></div>
        )}
      </section>
      <section className="rounded-2xl border bg-card p-6">
        <h2 className="font-bold">تفاصيل الطلب</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {order.lines.map((l) => (
            <li key={l.key} className="flex justify-between gap-2"><span>{l.quantity}× {l.name} {l.sizeLabel && `(${l.sizeLabel})`}</span><span>{formatIQD(l.unitPrice * l.quantity)}</span></li>
          ))}
          <li className="flex justify-between border-t pt-2"><span>التوصيل</span><span>{order.delivery ? formatIQD(order.delivery) : "مجاني"}</span></li>
          <li className="flex justify-between font-extrabold"><span>الإجمالي</span><span className="text-primary">{formatIQD(order.total)}</span></li>
        </ul>
        <h2 className="mt-6 font-bold">العنوان</h2>
        <p className="mt-2 text-sm text-muted-foreground">{a.name} · <span dir="ltr">{a.phone}</span><br />{a.complex} · بلوك {a.block} · عمارة {a.building} · شقة {a.apartment}</p>
      </section>
    </div>
  );
}
