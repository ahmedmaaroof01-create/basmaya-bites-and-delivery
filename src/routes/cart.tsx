import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Minus, Plus, Trash2, LocateFixed, MapPin } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { COMPLEXES } from "@/lib/menu-data";
import { cartTotals, formatIQD } from "@/lib/pricing";
import { actions, useStore, type Address } from "@/lib/store";
import { createOrder, saveTrackingCredentials } from "@/lib/supabase-api";

export const Route = createFileRoute("/cart")({
  head: () => ({
    meta: [
      { title: "السلة وإتمام الطلب | مطعمكم بسماية" },
      { name: "description", content: "راجع طلبك وأدخل عنوانك في بسماية لإتمام الطلب." },
      { property: "og:title", content: "السلة وإتمام الطلب | مطعمكم بسماية" },
      { property: "og:description", content: "راجع طلبك وأدخل عنوانك في بسماية لإتمام الطلب." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CartPage,
});

const empty: Address = { name: "", phone: "", complex: "", block: "", building: "", apartment: "", notes: "" };
const SAVED_ADDRESSES_KEY = "mat3amkom-saved-addresses-v1";
type SavedAddress = { id: string; label: string; address: Address; location: { latitude: number; longitude: number } | null; isDefault: boolean };

function CartPage() {
  const cart = useStore((s) => s.cart);
  const navigate = useNavigate();
  const [addr, setAddr] = useState<Address>(empty);
  const [location, setLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState("");
  useEffect(() => {
    try {
      const stored = JSON.parse(window.localStorage.getItem(SAVED_ADDRESSES_KEY) || "[]");
      if (Array.isArray(stored)) {
        const valid = stored.filter((item): item is SavedAddress => item && typeof item.id === "string" && item.address && typeof item.address === "object");
        setSavedAddresses(valid);
        const preferred = valid.find((item) => item.isDefault) || valid[0];
        if (preferred) { setAddr(preferred.address); setLocation(preferred.location || null); setSelectedAddressId(preferred.id); }
      }
    } catch { window.localStorage.removeItem(SAVED_ADDRESSES_KEY); }
  }, []);
  function persistAddresses(next: SavedAddress[]) {
    setSavedAddresses(next);
    try { window.localStorage.setItem(SAVED_ADDRESSES_KEY, JSON.stringify(next)); }
    catch { toast.error("تعذر حفظ العناوين على هذا الجهاز"); }
  }
  function saveCurrentAddress() {
    if (!addr.name.trim() || !/^07\\d{9}$/.test(addr.phone.replace(/\\s/g, "")) || !addr.complex || !addr.block.trim() || !addr.building.trim() || !addr.apartment.trim()) {
      toast.error("أكمل الاسم والهاتف وعنوان بسماية قبل حفظه"); return;
    }
    const id = selectedAddressId || (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}`);
    const existing = savedAddresses.some((item) => item.id === id);
    const entry: SavedAddress = { id, label: `${addr.complex} · بلوك ${addr.block} · عمارة ${addr.building}`, address: { ...addr }, location, isDefault: savedAddresses.length === 0 || savedAddresses.some((item) => item.id === id && item.isDefault) };
    persistAddresses(existing ? savedAddresses.map((item) => item.id === id ? entry : item) : [...savedAddresses, entry]);
    setSelectedAddressId(id); toast.success("تم حفظ العنوان على هذا الجهاز");
  }
  function chooseSavedAddress(id: string) {
    const entry = savedAddresses.find((item) => item.id === id);
    if (!entry) return;
    setAddr(entry.address); setLocation(entry.location || null); setSelectedAddressId(id);
  }
  function removeSavedAddress(id: string) {
    const next = savedAddresses.filter((item) => item.id !== id);
    if (selectedAddressId === id) { setSelectedAddressId(""); setAddr(empty); setLocation(null); }
    if (next.length && !next.some((item) => item.isDefault)) next[0] = { ...next[0], isDefault: true };
    persistAddresses(next);
  }
  const [locationState, setLocationState] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const deliveryFee = useStore((s) => s.deliveryFee);
  const freeDeliveryThreshold = useStore((s) => s.freeDeliveryThreshold);
  const deliveryAreaId = useStore((s) => s.deliveryAreaId);
  const { subtotal, delivery, total } = cartTotals(cart, deliveryFee, freeDeliveryThreshold);
  function useCurrentLocation() {
    if (!navigator.geolocation) {
      setLocationState("error");
      toast.error("المتصفح لا يدعم تحديد الموقع");
      return;
    }
    setLocationState("loading");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocation({ latitude: position.coords.latitude, longitude: position.coords.longitude });
        setLocationState("ready");
      },
      () => {
        setLocationState("error");
        toast.error("تعذر تحديد الموقع. اسمح للمتصفح بالوصول إلى موقعك أو أدخل العنوان يدوياً");
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    );
  }
  const mapSrc = location
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${location.longitude - 0.002}%2C${location.latitude - 0.0015}%2C${location.longitude + 0.002}%2C${location.latitude + 0.0015}&layer=mapnik&marker=${location.latitude}%2C${location.longitude}`
    : "";
  const up = (k: keyof Address) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setAddr({ ...addr, [k]: e.target.value });

  if (cart.length === 0)
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <div className="text-6xl">🛍️</div>
        <h1 className="mt-4 text-2xl font-bold">سلتك فارغة</h1>
        <p className="mt-2 text-muted-foreground">تصفح القائمة وأضف وجباتك المفضلة.</p>
        <Button asChild className="mt-6"><Link to="/">تصفح القائمة</Link></Button>
      </div>
    );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!/^07\d{9}$/.test(addr.phone.replace(/\s/g, ""))) {
      toast.error("رقم الهاتف يجب أن يبدأ بـ 07 ويتكون من 11 رقماً");
      return;
    }
    try {
      if (!deliveryAreaId) throw new Error("منطقة التوصيل غير مهيأة حالياً");
      const created = await createOrder({
        customerName: addr.name,
        customerPhone: addr.phone.replace(/\s/g, ""),
        complex: addr.complex,
        block: addr.block,
        building: addr.building,
        apartment: addr.apartment,
        notes: addr.notes,
        lines: cart,
        deliveryAreaId,
        ...(location ? location : {}),
      });
      saveTrackingCredentials(created.orderNumber, created.trackingToken);
      actions.clearCart();
      toast.success("تم تسجيل طلبك في النظام");
      void navigate({ to: "/track/$orderId", params: { orderId: String(created.orderNumber) } });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "تعذر إرسال الطلب");
    }
  }

  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 lg:grid-cols-[1fr_380px]">
      <form id="checkout" onSubmit={submit} className="space-y-6">
        <section className="rounded-2xl border bg-card p-5">
          <h1 className="mb-4 text-xl font-bold">سلة الطلب</h1>
          <ul className="divide-y">
            {cart.map((l) => (
              <li key={l.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{l.name}</div>
                    <div className="truncate text-xs text-muted-foreground">{[l.sizeLabel, ...l.addonLabels].filter(Boolean).join(" · ")}</div>
                    <div className="text-sm text-primary">{formatIQD(l.unitPrice * l.quantity)}</div>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <Button type="button" size="icon" variant="outline" className="size-8" aria-label="زيادة" onClick={() => actions.setQty(l.key, l.quantity + 1)}><Plus /></Button>
                  <span className="w-6 text-center">{l.quantity}</span>
                  <Button type="button" size="icon" variant="outline" className="size-8" aria-label="إنقاص" onClick={() => actions.setQty(l.key, l.quantity - 1)}>{l.quantity === 1 ? <Trash2 /> : <Minus />}</Button>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border bg-card p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-bold">عنوان التوصيل في بسماية</h2><Button type="button" size="sm" variant="outline" onClick={saveCurrentAddress}>حفظ هذا العنوان</Button></div>
          {savedAddresses.length > 0 && <div className="mb-4 rounded-xl border p-3"><Label htmlFor="saved-address">عناويني المحفوظة على هذا الجهاز</Label><div className="mt-2 flex flex-wrap gap-2"><select id="saved-address" value={selectedAddressId} onChange={(event) => chooseSavedAddress(event.target.value)} className="h-10 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-sm"><option value="">عنوان جديد</option>{savedAddresses.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select>{selectedAddressId && <Button type="button" size="sm" variant="ghost" onClick={() => removeSavedAddress(selectedAddressId)}>حذف العنوان</Button>}</div><p className="mt-2 text-xs text-muted-foreground">العناوين محفوظة محلياً في هذا المتصفح، ولا تتم مزامنتها بين الأجهزة.</p></div>}
          <div className="mb-4 rounded-xl border border-dashed p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm"><MapPin className="size-4 text-primary" /><span className="font-semibold">موقع التوصيل على الخريطة</span></div>
              <Button type="button" variant="outline" size="sm" onClick={useCurrentLocation} disabled={locationState === "loading"}><LocateFixed className="size-4" />{locationState === "loading" ? "جارٍ تحديد الموقع…" : location ? "تحديث موقعي" : "استخدم موقعي"}</Button>
            </div>
            {location && <><p className="mt-2 text-xs text-muted-foreground" dir="ltr">{location.latitude.toFixed(6)}, {location.longitude.toFixed(6)}</p><iframe title="موقع التوصيل" src={mapSrc} loading="lazy" className="mt-3 h-48 w-full rounded-lg border-0" referrerPolicy="no-referrer-when-downgrade" /><a className="mt-2 inline-block text-xs font-semibold text-primary underline" href={`https://www.openstreetmap.org/?mlat=${location.latitude}&mlon=${location.longitude}#map=17/${location.latitude}/${location.longitude}`} target="_blank" rel="noreferrer">فتح الخريطة بشكل كامل</a></>}
            {!location && <p className="mt-2 text-xs text-muted-foreground">اختياري: حدّد موقعك لتسهيل وصول المندوب، أو أكمل إدخال المجمع والبلوك يدوياً.</p>}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5"><Label htmlFor="name">الاسم</Label><Input id="name" required value={addr.name} onChange={up("name")} /></div>
            <div className="space-y-1.5"><Label htmlFor="phone">رقم الهاتف</Label><Input id="phone" required dir="ltr" inputMode="tel" placeholder="07XX XXX XXXX" value={addr.phone} onChange={up("phone")} /></div>
            <div className="space-y-1.5">
              <Label htmlFor="complex">المجمع</Label>
              <select id="complex" required value={addr.complex} onChange={up("complex")} className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm">
                <option value="">اختر المجمع</option>
                {COMPLEXES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="space-y-1.5"><Label htmlFor="block">رقم البلوك</Label><Input id="block" required inputMode="numeric" value={addr.block} onChange={up("block")} /></div>
            <div className="space-y-1.5"><Label htmlFor="building">رقم العمارة</Label><Input id="building" required inputMode="numeric" value={addr.building} onChange={up("building")} /></div>
            <div className="space-y-1.5"><Label htmlFor="apartment">رقم الشقة</Label><Input id="apartment" required inputMode="numeric" value={addr.apartment} onChange={up("apartment")} /></div>
            <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="notes">ملاحظات (اختياري)</Label><Textarea id="notes" value={addr.notes} onChange={up("notes")} /></div>
          </div>
        </section>
      </form>

      <aside className="h-fit rounded-2xl border bg-card p-5 lg:sticky lg:top-24">
        <h2 className="mb-4 text-lg font-bold">ملخص الطلب</h2>
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between"><dt>المجموع الفرعي</dt><dd>{formatIQD(subtotal)}</dd></div>
          <div className="flex justify-between"><dt>رسوم التوصيل</dt><dd>{delivery === 0 ? "مجاني" : formatIQD(delivery)}</dd></div>
          {delivery > 0 && <p className="text-xs text-muted-foreground">أضف {formatIQD(Math.max(0, freeDeliveryThreshold - subtotal))} للحصول على توصيل مجاني</p>}
          
          <div className="flex justify-between border-t pt-3 text-lg font-extrabold"><dt>الإجمالي</dt><dd className="text-primary">{formatIQD(total)}</dd></div>
        </dl>
        <p className="mt-3 text-xs text-muted-foreground">الدفع نقداً عند الاستلام</p>
        <Button type="submit" form="checkout" size="lg" className="mt-4 w-full">تأكيد الطلب</Button>
      </aside>
    </div>
  );
}
