import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { saveTrackingCredentials } from "@/lib/supabase-api";

export const Route = createFileRoute("/track/")({
  head: () => ({ meta: [
    { title: "تتبع الطلب | ستي فود" },
    { name: "description", content: "تابع طلبك في ستي فود باستخدام رقم الطلب ورمز التتبع." },
    { property: "og:title", content: "تتبع الطلب | ستي فود بسماية" },
    { property: "og:description", content: "متابعة طلبات ستي فود في بسماية وحالاتها بأمان." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  component: TrackList,
});

function TrackList() {
  const [orderNumber, setOrderNumber] = useState("");
  const [token, setToken] = useState("");
  const navigate = useNavigate();
  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!/^\d+$/.test(orderNumber.trim()) || token.trim().length < 20) return;
    saveTrackingCredentials(Number(orderNumber.trim()), token.trim());
    void navigate({ to: "/track/$orderId", params: { orderId: orderNumber.trim() } });
  }
  return (
    <div className="mx-auto max-w-lg px-4 py-12">
      <h1 className="text-2xl font-bold">تتبع طلبك</h1>
      <p className="mt-2 text-sm text-muted-foreground">أدخل رقم الطلب ورمز التتبع اللذين ظهرا بعد تأكيد الطلب. لا يمكن الاطلاع على الطلب برقم الطلب وحده.</p>
      <form className="mt-6 space-y-3" onSubmit={submit}>
        <div><label htmlFor="order-number" className="mb-1 block text-sm font-semibold">رقم الطلب</label><Input id="order-number" dir="ltr" inputMode="numeric" value={orderNumber} onChange={(event) => setOrderNumber(event.target.value)} required /></div>
        <div><label htmlFor="tracking-token" className="mb-1 block text-sm font-semibold">رمز التتبع</label><Input id="tracking-token" dir="ltr" value={token} onChange={(event) => setToken(event.target.value)} required autoComplete="off" /></div>
        <Button type="submit" className="w-full">عرض حالة الطلب</Button>
      </form>
    </div>
  );
}
