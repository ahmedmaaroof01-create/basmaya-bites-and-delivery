import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { AdminNav } from "@/components/AdminNav";
import { Button } from "@/components/ui/button";
import { formatIQD } from "@/lib/pricing";
import { actions, STATUS_FLOW, STATUS_LABELS, useStore, type OrderStatus } from "@/lib/store";

export const Route = createFileRoute("/admin/orders")({
  head: () => ({
    meta: [
      { title: "الطلبات الواردة | ستي فود" },
      { name: "description", content: "إدارة الطلبات الواردة وتحديث حالاتها." },
      { property: "og:title", content: "الطلبات الواردة | ستي فود" },
      { property: "og:description", content: "إدارة الطلبات الواردة وتحديث حالاتها." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminOrders,
});

const filters: (OrderStatus | "all")[] = ["all", ...STATUS_FLOW, "cancelled"];

function AdminOrders() {
  const orders = useStore((s) => s.orders);
  const [filter, setFilter] = useState<OrderStatus | "all">("all");
  const shown = orders.filter((o) => filter === "all" || o.status === filter);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="mb-4 text-2xl font-bold">لوحة الإدارة</h1>
      <AdminNav />
      <div className="mb-4 flex gap-2 overflow-x-auto">
        {filters.map((f) => (
          <button key={f} onClick={() => setFilter(f)} className={`shrink-0 rounded-full border px-3 py-1.5 text-sm ${filter === f ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`}>
            {f === "all" ? "الكل" : STATUS_LABELS[f]} ({f === "all" ? orders.length : orders.filter((o) => o.status === f).length})
          </button>
        ))}
      </div>
      {shown.length === 0 ? <p className="rounded-2xl border bg-card p-10 text-center text-muted-foreground">لا توجد طلبات. جرّب إرسال طلب من صفحة القائمة.</p> : (
        <div className="grid gap-4 md:grid-cols-2">
          {shown.map((o) => {
            const idx = STATUS_FLOW.indexOf(o.status);
            const next = idx >= 0 && idx < STATUS_FLOW.length - 1 ? STATUS_FLOW[idx + 1] : undefined;
            return (
              <article key={o.id} className="rounded-2xl border bg-card p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Link to="/track/$orderId" params={{ orderId: o.id }} className="font-extrabold hover:text-primary" dir="ltr">{o.id}</Link>
                    <div className="text-xs text-muted-foreground">{new Date(o.createdAt).toLocaleString("ar-IQ")}</div>
                  </div>
                  <span className="rounded-full bg-secondary px-3 py-1 text-sm font-semibold">{STATUS_LABELS[o.status]}</span>
                </div>
                <ul className="mt-3 text-sm">
                  {o.lines.map((l) => <li key={l.key}>{l.quantity}× {l.name}{l.sizeLabel && ` (${l.sizeLabel})`}{l.addonLabels.length > 0 && ` + ${l.addonLabels.join("، ")}`}</li>)}
                </ul>
                <div className="mt-3 rounded-lg bg-muted p-3 text-sm">
                  <div className="font-semibold">{o.address.name} · <a href={`tel:${o.address.phone}`} dir="ltr" className="text-primary">{o.address.phone}</a></div>
                  <div>{o.address.complex} · بلوك {o.address.block} · عمارة {o.address.building} · شقة {o.address.apartment}</div>
                  {o.address.notes && <div className="text-muted-foreground">ملاحظة: {o.address.notes}</div>}
                </div>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <span className="font-extrabold text-primary">{formatIQD(o.total)}</span>
                  <div className="flex gap-2">
                    {o.status !== "delivered" && o.status !== "cancelled" && (
                      <Button size="sm" variant="outline" onClick={() => actions.setStatus(o.id, "cancelled")}>إلغاء</Button>
                    )}
                    {next && <Button size="sm" onClick={() => actions.setStatus(o.id, next)}>نقل إلى: {STATUS_LABELS[next]}</Button>}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
