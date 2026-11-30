import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, Utensils, QrCode, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { actions, useStore } from "@/lib/store";
import { formatIQD } from "@/lib/pricing";
import { SafeImage } from "@/components/SafeImage";
import { createReservation, ensureCustomerIdentity, getReservationQrImage, loadCustomerReservations, loadMyOrders, requestCustomerOtp, verifyCustomerOtp, type ReservationRecord } from "@/lib/supabase-api";

export const Route = createFileRoute("/reservations")({
  head: () => ({ meta: [
    { title: "حجز طاولة وطلب مسبق | مطعمكم" },
    { name: "description", content: "احجز طاولتك في مطعمكم بسماية واختر وجباتك قبل الوصول." },
    { name: "robots", content: "noindex" },
  ] }),
  component: ReservationsPage,
});

function localDateTimeDefault() {
  const date = new Date(Date.now() + 86400000);
  date.setHours(19, 0, 0, 0);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function ReservationsPage() {
  const menu = useStore((state) => state.menu);
  const catalogStatus = useStore((state) => state.catalogStatus);
  const [sessionReady, setSessionReady] = useState(false);
  const [phone, setPhone] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [phoneVerified, setPhoneVerified] = useState(false);
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [fullName, setFullName] = useState("");
  const [startsAt, setStartsAt] = useState(localDateTimeDefault);
  const [partySize, setPartySize] = useState(2);
  const [durationMinutes, setDurationMinutes] = useState(90);
  const [notes, setNotes] = useState("");
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [sizes, setSizes] = useState<Record<string, "regular" | "large">>({});
  const [saving, setSaving] = useState(false);
  const [reservations, setReservations] = useState<ReservationRecord[]>([]);
  const [loadingReservations, setLoadingReservations] = useState(false);
  const [qrImages, setQrImages] = useState<Record<string, string>>({});
  const qrUrlsRef = useRef<string[]>([]);
  const [activeTab, setActiveTab] = useState<"new" | "history" | "orders">("new");
  const [myOrders, setMyOrders] = useState<{ id: string; order_number: number; status: string; total: number; created_at: string; order_items: { product_name: string; quantity: number; line_total: number }[] }[]>([]);

  const selectedItems = useMemo(() => menu.filter((item) => (quantities[item.id] || 0) > 0), [menu, quantities]);
  const subtotal = selectedItems.reduce((sum, item) => {
    const size = sizes[item.id] || "regular";
    const price = size === "large" && item.sizes.length ? item.price + (item.sizes.find((x) => x.id === "large")?.priceDelta || 0) : item.price;
    return sum + price * (quantities[item.id] || 0);
  }, 0);

  async function refreshOrders() {
    try { const result = await loadMyOrders(); setMyOrders(result.orders || []); }
    catch (error) { toast.error(error instanceof Error ? error.message : "تعذر تحميل طلباتك"); }
  }

  async function refreshReservations() {
    setLoadingReservations(true);
    try {
      const result = await loadCustomerReservations();
      setReservations(result.reservations || []);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "تعذر تحميل الحجوزات");
    } finally {
      setLoadingReservations(false);
    }
  }

  useEffect(() => {
    void actions.loadCatalog();
    let active = true;
    void (async () => {
      try {
        // Restore the persistent anonymous customer identity bootstrap.
        // If Anonymous Sign-ins are disabled, keep the page usable so the customer
        // can still authenticate with the in-app phone OTP flow below.
        const anonymousOrExistingSession = await ensureCustomerIdentity();
        const user = anonymousOrExistingSession?.user;
        const savedPhone = window.localStorage.getItem("mat3amkom_reservation_phone") || "";
        const authPhone = user?.phone || "";
        const initialPhone = savedPhone || (authPhone.startsWith("+964") ? "0" + authPhone.slice(4) : authPhone);
        if (!active) return;
        setPhone(initialPhone);
        setPhoneVerified(Boolean(user?.phone && user?.phone_confirmed_at && anonymousOrExistingSession?.access_token));
        setFullName(String(user?.user_metadata?.full_name || window.localStorage.getItem("mat3amkom_customer_name") || ""));
        setSessionReady(true);
        if (user?.phone) void refreshReservations();
      } catch (error) {
        if (active) {
          setSessionReady(true);
          toast.error(error instanceof Error ? error.message : "تعذر تهيئة حساب الحجز على هذا الجهاز");
        }
      }
    })();
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      if (session?.user?.phone && session.user.phone_confirmed_at) {
        setPhoneVerified(true);
        void refreshReservations();
      }
    });
    return () => { active = false; data.subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    let active = true;
    const pending = reservations.filter((item) => item.status === "confirmed" && item.qrPayload && !qrImages[item.id]);
    void Promise.all(pending.map(async (item) => {
      try {
        const src = await getReservationQrImage(item.id);
        if (active) { qrUrlsRef.current.push(src); setQrImages((current) => ({ ...current, [item.id]: src })); }
        else URL.revokeObjectURL(src);
      } catch { /* QR remains unavailable until the reservation is confirmed */ }
    }));
    return () => { active = false; };
  }, [reservations, qrImages]);

  useEffect(() => () => qrUrlsRef.current.forEach((src) => URL.revokeObjectURL(src)), []);

  async function sendCustomerOtp() {
    const cleaned = phone.replace(/\s/g, "");
    if (!/^07\d{9}$/.test(cleaned)) {
      toast.error("أدخل رقم هاتف عراقي صحيح يبدأ بـ 07 ويتكون من 11 رقماً");
      return;
    }
    setOtpSending(true);
    try {
      await requestCustomerOtp(cleaned);
      setOtpSent(true);
      setOtpCode("");
      toast.success("تم طلب رمز التحقق. تحقق من رسائل SMS على هاتفك.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "تعذر إرسال رمز التحقق");
    } finally {
      setOtpSending(false);
    }
  }

  async function verifyCustomerPhone() {
    if (!/^\d{6}$/.test(otpCode.trim())) {
      toast.error("أدخل رمز التحقق المكوّن من 6 أرقام");
      return;
    }
    setOtpVerifying(true);
    try {
      await verifyCustomerOtp(phone, otpCode.trim());
      setPhoneVerified(true);
      window.localStorage.setItem("mat3amkom_reservation_phone", phone.replace(/\s/g, ""));
      toast.success("تم التحقق من رقم هاتفك بنجاح");
      await refreshReservations();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "رمز التحقق غير صحيح أو انتهت صلاحيته");
    } finally {
      setOtpVerifying(false);
    }
  }

  async function submitReservation(event: React.FormEvent) {
    event.preventDefault();
    if (!phoneVerified) {
      toast.error("تحقق من رقم هاتفك أولاً لإكمال الحجز");
      return;
    }
    if (!/^07\d{9}$/.test(phone.replace(/\s/g, ""))) {
      toast.error("أدخل رقم هاتف عراقي صحيح يبدأ بـ 07 ويتكون من 11 رقماً");
      return;
    }
    if (!fullName.trim() || fullName.trim().length < 2) {
      toast.error("أدخل اسمك الكامل");
      return;
    }
    if (!startsAt || new Date(startsAt).getTime() <= Date.now() + 30 * 60000) {
      toast.error("اختر موعداً بعد نصف ساعة على الأقل");
      return;
    }
    setSaving(true);
    try {
      const identity = await ensureCustomerIdentity();
      if (!identity?.access_token) throw new Error("تعذر إنشاء حسابك الرقمي على هذا الجهاز. يرجى المحاولة لاحقاً.");
      window.localStorage.setItem("mat3amkom_reservation_phone", phone.replace(/\s/g, ""));
      window.localStorage.setItem("mat3amkom_customer_name", fullName.trim());
      setUserPhone(phone.replace(/\s/g, ""));
      const result = await createReservation({
        customerName: fullName.trim(),
        customerPhone: phone.replace(/\s/g, ""),
        partySize,
        startsAt: new Date(startsAt).toISOString(),
        durationMinutes,
        notes,
        items: selectedItems.map((item) => ({ productId: item.id, quantity: quantities[item.id], size: sizes[item.id] || "regular" })),
      });
      toast.success(`تم استلام طلب الحجز رقم ${result.reservation.reservation_number}`);
      setQuantities({});
      setNotes("");
      await refreshReservations();
      setActiveTab("history");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "تعذر إرسال الحجز");
    } finally { setSaving(false); }
  }

  if (!sessionReady) return <div className="mx-auto max-w-3xl px-4 py-20 text-center text-muted-foreground">جارٍ التحقق من حسابك…</div>;

    return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
      <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-sm font-semibold text-primary">مطعمكم · بسماية</p><h1 className="mt-1 text-3xl font-extrabold">الحجوزات والطلبات المسبقة</h1><p className="mt-2 text-sm text-muted-foreground">اختر موعدك ووجباتك، وتحقق من رقم هاتفك برسالة SMS قبل إرسال الحجز.</p></div>
        <span className="text-sm text-muted-foreground">حسابك الرقمي محفوظ على هذا الجهاز</span>
      </header>
      <div className="mb-6 flex gap-2 border-b">
        <Button variant={activeTab === "new" ? "default" : "ghost"} onClick={() => setActiveTab("new")}>حجز طاولة</Button>
        <Button variant={activeTab === "history" ? "default" : "ghost"} onClick={() => { setActiveTab("history"); void refreshReservations(); }}>حجوزاتي</Button>
        <Button variant={activeTab === "orders" ? "default" : "ghost"} onClick={() => { setActiveTab("orders"); void refreshOrders(); }}>طلباتي</Button>
      </div>
      {activeTab === "new" ? (
        <form onSubmit={submitReservation} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="space-y-6">
            <section className="rb-reveal rounded-2xl border bg-card p-5 sm:p-6">
              <h2 className="mb-4 flex items-center gap-2 text-lg font-bold"><CalendarDays className="size-5 text-primary" /> تفاصيل الحجز</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div><Label htmlFor="reservation-name">الاسم</Label><Input id="reservation-name" value={fullName} onChange={(event) => setFullName(event.target.value)} required /></div>
                <div>
                  <Label htmlFor="reservation-mobile">رقم الهاتف</Label>
                  <Input id="reservation-mobile" value={phone} onChange={(event) => { setPhone(event.target.value); setPhoneVerified(false); setOtpSent(false); setOtpCode(""); }} placeholder="07XXXXXXXXX" inputMode="tel" autoComplete="tel" dir="ltr" required disabled={phoneVerified} />
                  {phoneVerified ? (
                    <p className="mt-2 text-xs font-semibold text-green-700">تم التحقق من رقم الهاتف</p>
                  ) : (
                    <div className="mt-2 space-y-2">
                      <Button type="button" variant="outline" size="sm" onClick={() => void sendCustomerOtp()} disabled={otpSending}>
                        {otpSending ? "جارٍ إرسال الرمز…" : otpSent ? "إعادة إرسال الرمز" : "إرسال رمز التحقق"}
                      </Button>
                      {otpSent && <div className="flex gap-2">
                        <Input aria-label="رمز التحقق" value={otpCode} onChange={(event) => setOtpCode(event.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="000000" inputMode="numeric" autoComplete="one-time-code" dir="ltr" maxLength={6} />
                        <Button type="button" onClick={() => void verifyCustomerPhone()} disabled={otpVerifying || otpCode.length !== 6}>{otpVerifying ? "جارٍ التحقق…" : "تحقق"}</Button>
                      </div>}
                    </div>
                  )}
                </div>
                <div><Label htmlFor="reservation-date">التاريخ والوقت</Label><Input id="reservation-date" type="datetime-local" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} required /></div>
                <div><Label htmlFor="reservation-party">عدد الأشخاص</Label><select id="reservation-party" value={partySize} onChange={(event) => setPartySize(Number(event.target.value))} className="h-10 w-full rounded-md border border-input bg-background px-3">{Array.from({ length: 12 }, (_, index) => index + 1).map((number) => <option key={number} value={number}>{number} أشخاص</option>)}</select></div>
                <div><Label htmlFor="reservation-duration">مدة الحجز</Label><select id="reservation-duration" value={durationMinutes} onChange={(event) => setDurationMinutes(Number(event.target.value))} className="h-10 w-full rounded-md border border-input bg-background px-3"><option value={60}>ساعة</option><option value={90}>ساعة ونصف</option><option value={120}>ساعتان</option><option value={180}>ثلاث ساعات</option></select></div>
                <div className="sm:col-span-2"><Label htmlFor="reservation-notes">ملاحظات خاصة</Label><Input id="reservation-notes" value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="مثلاً: طاولة عائلية أو كرسي طفل" /></div>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">تخصيص الطاولة يتم من المطعم بعد مراجعة التوفر. يجب التحقق من رقم الهاتف قبل إرسال الحجز.</p>
            </section>
            <section className="rb-reveal rounded-2xl border bg-card p-5 sm:p-6">
              <div className="mb-4 flex items-center justify-between"><h2 className="flex items-center gap-2 text-lg font-bold"><Utensils className="size-5 text-primary" /> اختر الطعام مسبقاً</h2><span className="text-xs text-muted-foreground">{selectedItems.length} أصناف</span></div>
              {catalogStatus === "loading" && <p className="py-6 text-center text-sm text-muted-foreground">جارٍ تحميل القائمة…</p>}
              {catalogStatus === "error" && <p className="py-6 text-center text-sm text-destructive">تعذر تحميل القائمة حالياً.</p>}
              <div className="grid gap-3 sm:grid-cols-2">
                {menu.filter((item) => item.available).map((item) => {
                  const quantity = quantities[item.id] || 0;
                  return <article key={item.id} className={`rb-card flex gap-3 rounded-xl border p-3 transition-colors ${quantity ? "border-primary/60 bg-primary/5" : "border-border"}`}>
                    <div className="size-20 shrink-0 overflow-hidden rounded-lg bg-muted"><SafeImage src={item.imageUrl} alt={item.name} className="h-full w-full object-cover" /></div>
                    <div className="min-w-0 flex-1"><h3 className="font-bold">{item.name}</h3><p className="mt-1 text-sm text-primary">{formatIQD(item.price)}</p>
                      {item.sizes.length > 0 && <select aria-label={`الحجم ${item.name}`} value={sizes[item.id] || "regular"} onChange={(event) => setSizes((current) => ({ ...current, [item.id]: event.target.value as "regular" | "large" }))} className="mt-2 h-8 w-full rounded-md border bg-background px-2 text-xs"><option value="regular">عادي</option><option value="large">كبير</option></select>}
                      <div className="mt-2 flex items-center gap-2"><Button type="button" size="icon" variant="outline" className="size-7" disabled={quantity === 0} onClick={() => setQuantities((current) => ({ ...current, [item.id]: Math.max(0, quantity - 1) }))}>−</Button><span className="min-w-5 text-center text-sm tabular-nums">{quantity}</span><Button type="button" size="icon" variant="outline" className="size-7" onClick={() => setQuantities((current) => ({ ...current, [item.id]: Math.min(30, quantity + 1) }))}>+</Button></div>
                    </div>
                  </article>;
                })}
              </div>
            </section>
          </div>
          <aside className="h-fit rounded-2xl border bg-card p-5 lg:sticky lg:top-24">
            <h2 className="font-bold">ملخص الحجز</h2>
            <div className="mt-4 flex justify-between text-sm"><span className="text-muted-foreground">عدد الأشخاص</span><span>{partySize}</span></div>
            <div className="mt-2 flex justify-between text-sm"><span className="text-muted-foreground">الأصناف المختارة</span><span>{selectedItems.reduce((sum, item) => sum + quantities[item.id], 0)}</span></div>
            <div className="mt-4 border-t pt-4"><div className="flex justify-between font-bold"><span>قيمة الطعام المسبق</span><span>{formatIQD(subtotal)}</span></div><p className="mt-2 text-xs leading-6 text-muted-foreground">هذه قيمة تقديرية للأصناف المختارة، وليست إثبات دفع. يتم تأكيد أي رسوم أو دفعات إضافية من المطعم.</p></div>
            <Button type="submit" className="mt-5 w-full" disabled={saving || !startsAt || !phoneVerified}>{saving ? "جارٍ إرسال الحجز…" : "تأكيد الحجز"}</Button>
            {!phoneVerified && <p className="mt-2 text-center text-xs text-muted-foreground">أكمل التحقق من رقم الهاتف قبل تأكيد الحجز.</p>}
            <p className="mt-3 text-center text-xs text-muted-foreground">سيظهر رمز QR بعد موافقة المطعم على الحجز.</p>
          </aside>
        </form>
      ) : activeTab === "history" ? (
        <section className="space-y-4">
          <div className="flex justify-end"><Button variant="outline" size="sm" onClick={() => void refreshReservations()} disabled={loadingReservations}><RefreshCw className="ml-2 size-4" /> تحديث</Button></div>
          {loadingReservations && <p className="py-8 text-center text-muted-foreground">جارٍ تحميل حجوزاتك…</p>}
          {!loadingReservations && reservations.length === 0 && <div className="rounded-2xl border bg-card p-10 text-center text-muted-foreground">لا توجد حجوزات بعد.</div>}
          {reservations.map((reservation) => <article key={reservation.id} className="grid gap-5 rounded-2xl border bg-card p-5 md:grid-cols-[1fr_190px]">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold">حجز رقم #{reservation.reservation_number}</h2><span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">{reservation.status === "pending" ? "بانتظار التأكيد" : reservation.status === "confirmed" ? "تم تأكيد الحجز" : reservation.status === "checked_in" ? "تم تسجيل الوصول" : reservation.status === "rejected" ? "مرفوض" : reservation.status === "cancelled" ? "ملغي" : reservation.status}</span></div>
              <p className="mt-3 text-sm text-muted-foreground">{new Date(reservation.starts_at).toLocaleString("ar-IQ", { dateStyle: "full", timeStyle: "short" })} · {reservation.party_size} أشخاص</p>
              <p className="mt-2 text-sm">قيمة الطعام المسبق: <strong>{formatIQD(Number(reservation.preorder_subtotal || 0))}</strong></p>
              {reservation.items?.length ? <ul className="mt-3 space-y-1 text-sm text-muted-foreground">{reservation.items.map((item) => <li key={item.id}>{item.product_name} × {item.quantity}</li>)}</ul> : <p className="mt-3 text-sm text-muted-foreground">لم يتم اختيار طعام مسبق.</p>}
            </div>
            {reservation.status === "confirmed" && qrImages[reservation.id] && <img src={qrImages[reservation.id]} alt="رمز QR لتأكيد الحضور" className="mx-auto w-40 rounded-lg bg-white p-2" />}
            {reservation.status === "confirmed" && qrImages[reservation.id] && <div className="text-center text-xs text-muted-foreground">اعرض الرمز عند الاستقبال لتأكيد حضورك</div>}
            {reservation.status === "checked_in" && <div className="flex items-center justify-center rounded-xl bg-primary/10 p-5 text-center text-sm font-semibold text-primary"><QrCode className="ml-2 size-5" /> تم تسجيل حضورك</div>}
          </article>)}
        </section>
      ) : (
        <section className="space-y-3">
          <h2 className="text-lg font-bold">سجل طلباتك</h2>
          {myOrders.length === 0 && <p className="rounded-xl border bg-card p-8 text-center text-muted-foreground">لا توجد طلبات مرتبطة بحسابك حتى الآن.</p>}
          {myOrders.map((order) => <article key={order.id} className="rounded-xl border bg-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2"><strong>طلب #{order.order_number}</strong><span className="rounded-full bg-primary/10 px-3 py-1 text-xs text-primary">{order.status === "pending" ? "بانتظار التأكيد" : order.status === "confirmed" ? "تم التأكيد" : order.status === "preparing" ? "قيد التحضير" : order.status === "out_for_delivery" ? "في الطريق" : order.status === "delivered" ? "تم التوصيل" : order.status === "cancelled" ? "ملغي" : order.status}</span></div>
            <p className="mt-2 text-xs text-muted-foreground">{new Date(order.created_at).toLocaleString("ar-IQ")}</p>
            <div className="mt-3 space-y-1 text-sm">{order.order_items?.map((item, index) => <div key={index} className="flex justify-between gap-2"><span>{item.product_name} × {item.quantity}</span><span>{formatIQD(Number(item.line_total))}</span></div>)}</div>
            <div className="mt-3 flex items-center justify-between border-t pt-3 text-sm font-bold"><span>الإجمالي</span><span>{formatIQD(Number(order.total))}</span></div>
          </article>)}
        </section>
      )}
    </main>
  );
}
