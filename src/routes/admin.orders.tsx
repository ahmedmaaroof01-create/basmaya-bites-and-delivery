import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AdminGate } from "@/components/AdminGate";
import { AdminNav } from "@/components/AdminNav";
import { Button } from "@/components/ui/button";
import { formatIQD } from "@/lib/pricing";
import { adminRequest, getAdminAccessToken } from "@/lib/supabase-api";
import { STATUS_LABELS, type OrderStatus } from "@/lib/store";

type AdminOrder = {
  id: string; order_number: number; created_at: string; status: OrderStatus;
  customer_name: string; customer_phone: string; address_text: string;
  building_letter?: string; building_number?: string; apartment_number?: string;
  customer_note?: string; admin_note?: string; total: number; subtotal: number;
  delivery_fee: number; payment_method?: string; payment_status?: "paid" | "unpaid" | "refunded";
  order_items: { product_name_ar: string; quantity: number; line_total_iqd: number }[];
};
const statuses: OrderStatus[] = ["pending", "confirmed", "modified", "preparing", "out_for_delivery", "delivered", "rejected", "cancelled"];

export const Route = createFileRoute("/admin/orders")({
  head: () => ({ meta: [
    { title: "الطلبات الواردة | مطعمكم" },
    { property: "og:title", content: "الطلبات الواردة | مطعمكم بسماية" },
    { property: "og:description", content: "متابعة طلبات مطعمكم في بسماية وحالاتها بأمان." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "description", content: "متابعة طلبات مطعمكم في بسماية وحالاتها بأمان." },
    { name: "robots", content: "noindex" },
  ] }),
  component: () => <AdminGate><AdminOrders /></AdminGate>,
});

function AdminOrders() {
  const token = getAdminAccessToken();
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [filter, setFilter] = useState<OrderStatus | "all">("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");

  async function load() {
    setLoading(true); setError("");
    try {
      const result = await adminRequest<{ orders: AdminOrder[] }>("admin/orders", "GET", undefined, token);
      setOrders(result.orders || []);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "تعذر تحميل الطلبات");
    } finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);

  async function updateStatus(order: AdminOrder, status: OrderStatus) {
    setBusyId(order.id); setError("");
    try {
      await adminRequest("admin/orders", "PATCH", { id: order.id, status, note: "تم تحديث الحالة من لوحة الإدارة" }, token);
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "تعذر تحديث الطلب");
    } finally { setBusyId(""); }
  }
  async function updatePaymentStatus(order: AdminOrder, payment_status: "paid" | "unpaid" | "refunded") {
    setBusyId(order.id); setError("");
    try { await adminRequest("admin/orders", "PATCH", { id: order.id, payment_status }, token); await load(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "تعذر تحديث حالة الدفع"); }
    finally { setBusyId(""); }
  }
  const shown = orders.filter((order) => filter === "all" || order.status === filter);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="mb-4 text-2xl font-bold">إدارة الطلبات</h1>
      <AdminNav />
      <div className="mb-4 flex gap-2 overflow-x-auto">
        {(["all", ...statuses] as const).map((status) => (
          <Button variant="outline" key={status} onClick={() => setFilter(status)} className={`shrink-0 rounded-full border px-3 py-1.5 text-sm ${filter === status ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`}>
            {status === "all" ? "الكل" : STATUS_LABELS[status]}
          </Button>
        ))}
      </div>
      {error && <p role="alert" className="mb-4 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
      {loading ? <p className="py-10 text-center text-muted-foreground">جارٍ تحميل الطلبات…</p> : shown.length === 0 ? (
        <p className="rounded-lg border bg-card p-10 text-center text-muted-foreground">لا توجد طلبات في هذا التصنيف.</p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {shown.map((order) => (
            <article key={order.id} className="rounded-lg border bg-card p-5">
              <div className="flex items-start justify-between gap-3">
                <div><div className="text-xs text-muted-foreground">طلب رقم</div><h2 className="text-xl font-extrabold" dir="ltr">#{order.order_number}</h2><div className="text-xs text-muted-foreground">{new Date(order.created_at).toLocaleString("ar-IQ")}</div></div>
                <span className="rounded-full bg-secondary px-3 py-1 text-sm font-semibold">{STATUS_LABELS[order.status] || order.status}</span>
              </div>
              <div className="mt-4 rounded-xl bg-muted p-3 text-sm">
                <div className="font-bold">{order.customer_name} · <a href={`tel:${order.customer_phone}`} dir="ltr" className="text-primary">{order.customer_phone}</a></div>
                <div className="mt-1">{order.address_text.split(" / https://www.openstreetmap.org/")[0]}</div>
                {order.address_text.includes("https://www.openstreetmap.org/?mlat=") && <a href={"https://www.openstreetmap.org/" + order.address_text.split("https://www.openstreetmap.org/").pop()} target="_blank" rel="noreferrer" className="mt-2 inline-flex text-xs font-semibold text-primary underline">فتح موقع العميل على الخريطة</a>}
                {(order.building_letter || order.building_number || order.apartment_number) && <div>عمارة {order.building_letter} {order.building_number} · شقة {order.apartment_number}</div>}
                {order.customer_note && <div className="mt-1">ملاحظة العميل: {order.customer_note}</div>}
              </div>
              <ul className="mt-4 space-y-1 text-sm">
                {(order.order_items || []).map((item, index) => <li key={index} className="flex justify-between gap-2"><span>{item.quantity}× {item.product_name_ar}</span><span>{formatIQD(Number(item.line_total_iqd))}</span></li>)}
              </ul>
              <div className="mt-4 flex justify-between border-t pt-3 text-sm"><span>المجموع الفرعي</span><span>{formatIQD(Number(order.subtotal))}</span></div>
              <div className="flex justify-between text-sm"><span>التوصيل</span><span>{formatIQD(Number(order.delivery_fee))}</span></div>
              <div className="mt-1 flex justify-between text-lg font-extrabold"><span>الإجمالي</span><span className="text-primary">{formatIQD(Number(order.total))}</span></div>
              <div className="mt-3 flex items-center justify-between gap-3 text-sm"><label htmlFor={`payment-${order.id}`} className="font-semibold">حالة الدفع</label><select id={`payment-${order.id}`} value={order.payment_status || "unpaid"} disabled={busyId === order.id} onChange={(event) => void updatePaymentStatus(order, event.target.value as "paid" | "unpaid" | "refunded")} className="h-9 rounded-md border border-input bg-background px-2"><option value="unpaid">غير مدفوع</option><option value="paid">مدفوع</option><option value="refunded">مسترد</option></select></div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <label htmlFor={`status-${order.id}`} className="text-sm font-semibold">تحديث الحالة</label>
                <select id={`status-${order.id}`} value={order.status} disabled={busyId === order.id} onChange={(event) => void updateStatus(order, event.target.value as OrderStatus)} className="h-9 min-w-0 flex-1 rounded-md border border-input bg-background px-2 text-sm">
                  {statuses.map((status) => <option key={status} value={status}>{STATUS_LABELS[status]}</option>)}
                </select>
              </div>
            </article>
          ))}
        </div>
      )}
      <Button variant="outline" className="mt-5" onClick={() => void load()} disabled={loading}>تحديث القائمة</Button>
    </div>
  );
}
