import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatIQD } from "@/lib/pricing";
import { STATUS_LABELS, useStore } from "@/lib/store";

export const Route = createFileRoute("/track/")({
  head: () => ({
    meta: [
      { title: "تتبع الطلب | ستي فود بسماية" },
      { name: "description", content: "تابع حالة طلبك من ستي فود خطوة بخطوة." },
      { property: "og:title", content: "تتبع الطلب | ستي فود بسماية" },
      { property: "og:description", content: "تابع حالة طلبك من ستي فود خطوة بخطوة." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TrackList,
});

function TrackList() {
  const orders = useStore((s) => s.orders);
  const [code, setCode] = useState("");
  const navigate = useNavigate();
  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-2xl font-bold">تتبع طلبك</h1>
      <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (code.trim()) void navigate({ to: "/track/$orderId", params: { orderId: code.trim().toUpperCase() } }); }}>
        <Input dir="ltr" placeholder="CF-12340" value={code} onChange={(e) => setCode(e.target.value)} aria-label="رقم الطلب" />
        <Button type="submit">تتبع</Button>
      </form>
      <h2 className="mt-10 mb-3 font-bold">طلباتي</h2>
      {orders.length === 0 ? <p className="text-muted-foreground">لا توجد طلبات بعد.</p> : (
        <ul className="space-y-3">
          {orders.map((o) => (
            <li key={o.id}>
              <Link to="/track/$orderId" params={{ orderId: o.id }} className="flex items-center justify-between rounded-xl border bg-card p-4 hover:shadow-md">
                <div><div className="font-bold" dir="ltr">{o.id}</div><div className="text-sm text-muted-foreground">{formatIQD(o.total)}</div></div>
                <span className="rounded-full bg-secondary px-3 py-1 text-sm">{STATUS_LABELS[o.status]}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
