import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ClipboardList, RefreshCw, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatIQD } from "@/lib/pricing";
import { loadMyOrders, type CustomerOrder } from "@/lib/supabase-api";
import { STATUS_LABELS } from "@/lib/store";
import { PushNotificationSettings } from "@/components/PushNotificationSettings";

export const Route = createFileRoute("/my-orders")({
  head: () => ({ meta: [
    { title: "طلباتي | مطعمكم بسماية" },
    { name: "description", content: "سجل طلباتك الحالية والسابقة في مطعمكم." },
    { name: "robots", content: "noindex" },
  ] }),
  component: MyOrdersPage,
});

function MyOrdersPage() {
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function refresh() {
    setLoading(true);
    setError("");
    try {
      const result = await loadMyOrders();
      setOrders(result.orders || []);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "تعذر تحميل سجل الطلبات");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void refresh(); }, []);

  return (
    <main className="mx-auto max-w-4xl px-4 py-10">
      <div className="mb-7 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">حسابك على هذا الجهاز</p>
          <h1 className="mt-1 text-2xl font-extrabold">طلباتي</h1>
          <p className="mt-2 text-sm text-muted-foreground">تُحفظ طلباتك على حسابك الرقمي وتظهر هنا تلقائياً عند عودتك من الجهاز نفسه.</p>
        </div>
        <Button type="button" variant="outline" onClick={() => void refresh()} disabled={loading}>
          <RefreshCw className={loading ? "ml-2 size-4 animate-spin" : "ml-2 size-4"} /> تحديث
        </Button>
      </div>

      <div className="mb-6"><PushNotificationSettings /></div>
      {loading ? (
        <p className="py-12 text-center text-muted-foreground">جارٍ تحميل طلباتك…</p>
      ) : error ? (
        <section className="rounded-xl border bg-card p-6 text-center">
          <ClipboardList className="mx-auto size-8 text-muted-foreground" />
          <p className="mt-3 font-semibold">لا يوجد حساب عميل محفوظ على هذا الجهاز بعد</p>
          <p className="mt-2 text-sm text-muted-foreground">{error}. ستُنشأ هويتك الرقمية تلقائياً عند إتمام أول طلب، إذا كانت ميزة الحسابات المجهولة مفعّلة في إعدادات الخادم.</p>
          <Button asChild className="mt-5"><Link to="/">ابدأ طلباً جديداً</Link></Button>
        </section>
      ) : orders.length === 0 ? (
        <section className="rounded-xl border border-dashed p-10 text-center">
          <ShoppingBag className="mx-auto size-9 text-muted-foreground" />
          <h2 className="mt-3 font-bold">لا توجد طلبات سابقة</h2>
          <p className="mt-2 text-sm text-muted-foreground">عند إتمام أول طلب، سيظهر سجل طلباتك هنا تلقائياً.</p>
          <Button asChild className="mt-5"><Link to="/">تصفح القائمة</Link></Button>
        </section>
      ) : (
        <div className="grid gap-3">
          {orders.map((order) => (
            <article key={order.id} className="rb-card rounded-xl border bg-card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="font-bold">طلب من مطعمكم</div>
                  <p className="mt-1 text-xs text-muted-foreground">{new Date(order.created_at).toLocaleString("ar-IQ")}</p>
                </div>
                <span className="rounded-full bg-primary/10 px-3 py-1 text-sm font-semibold text-primary">{STATUS_LABELS[order.status as keyof typeof STATUS_LABELS] || order.status}</span>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                <div>
                  <p className="text-xs text-muted-foreground">إجمالي الطلب</p>
                  <p className="text-lg font-extrabold">{formatIQD(Number(order.total))}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{order.order_items.reduce((sum, item) => sum + item.quantity, 0)} صنف</p>
                </div>
                <Button asChild variant="outline"><Link to="/track/$orderId" params={{ orderId: String(order.order_number) }}>متابعة الحالة</Link></Button>
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
