import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Camera, CameraOff, CheckCircle2, Plus, QrCode, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { formatIQD } from "@/lib/pricing";
import { AdminGate } from "@/components/AdminGate";
import { AdminNav } from "@/components/AdminNav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getAdminAccessToken, loadAdminReservations, loadAdminTables, updateAdminReservation, previewAdminCheckIn, adminCheckInReservation, saveAdminTable, deleteAdminTable, type AdminCheckInPreview, type ReservationRecord } from "@/lib/supabase-api";

type BarcodeDetectorConstructor = new (options: { formats: string[] }) => { detect(source: HTMLVideoElement): Promise<{ rawValue?: string }[]> };
type BarcodeWindow = Window & { BarcodeDetector?: BarcodeDetectorConstructor };

type RestaurantTable = { id: string; table_code: string; display_name: string; capacity: number; area_name?: string; is_active: boolean; sort_order: number };

export const Route = createFileRoute("/admin/reservations")({
  head: () => ({ meta: [{ title: "إدارة الحجوزات والاستقبال | مطعمكم" }, { name: "robots", content: "noindex" }] }),
  component: () => <AdminGate><AdminReservations /></AdminGate>,
});

function AdminReservations() {
  const token = getAdminAccessToken();
  const [reservations, setReservations] = useState<ReservationRecord[]>([]);
  const [tables, setTables] = useState<RestaurantTable[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [qrInput, setQrInput] = useState("");
  const [checkingIn, setCheckingIn] = useState(false);
  const [checkInPreview, setCheckInPreview] = useState<AdminCheckInPreview | null>(null);
  const [previewingQr, setPreviewingQr] = useState(false);
  const [tableDraft, setTableDraft] = useState({ table_code: "", display_name: "", capacity: 2, area_name: "الصالة", sort_order: 0 });
  const [savingTable, setSavingTable] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [reviewReservation, setReviewReservation] = useState<ReservationRecord | null>(null);
  const [reviewTableId, setReviewTableId] = useState("");

  async function load() {
    setLoading(true); setError("");
    try {
      const [reservationData, tableData] = await Promise.all([loadAdminReservations(token), loadAdminTables(token)]);
      setReservations(reservationData.reservations || []);
      setTables(tableData.tables || []);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "تعذر تحميل الحجوزات");
    } finally { setLoading(false); }
  }

  useEffect(() => { void load(); }, []);

  async function update(reservation: ReservationRecord, status: string, tableId?: string | null): Promise<boolean> {
    setBusyId(reservation.id);
    try {
      const result = await updateAdminReservation(token, { id: reservation.id, status, ...(status === "confirmed" ? { tableId: tableId || null } : {}) });
      if (result.qrPayload) setQrInput(result.qrPayload);
      toast.success(status === "confirmed" ? "تم تأكيد الحجز وإصدار رمز QR" : "تم تحديث حالة الحجز");
      await load();
      return true;
    } catch (reason) { toast.error(reason instanceof Error ? reason.message : "تعذر تحديث الحجز"); return false; }
    finally { setBusyId(""); }
  }

  async function assignTable(reservation: ReservationRecord, tableId: string) {
    setBusyId(reservation.id);
    try {
      await updateAdminReservation(token, { id: reservation.id, tableId: tableId || null });
      toast.success("تم تحديث تخصيص الطاولة");
      await load();
    } catch (reason) { toast.error(reason instanceof Error ? reason.message : "تعذر تخصيص الطاولة"); }
    finally { setBusyId(""); }
  }

  async function previewCheckIn(qrPayload: string) {
    const value = qrPayload.trim();
    if (!value) return;
    setPreviewingQr(true);
    setCheckInPreview(null);
    try {
      const preview = await previewAdminCheckIn(token, value);
      setQrInput(value);
      setCheckInPreview(preview);
      if (!preview.canCheckIn) toast.error(preview.reason || "لا يمكن تسجيل الحضور لهذا الحجز الآن");
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : "تعذر قراءة تفاصيل الحجز");
    } finally { setPreviewingQr(false); }
  }

  async function checkIn(event: React.FormEvent) {
    event.preventDefault();
    await previewCheckIn(qrInput);
  }

  async function confirmCheckIn() {
    if (!checkInPreview?.canCheckIn || !qrInput.trim()) return;
    setCheckingIn(true);
    try {
      await adminCheckInReservation(token, qrInput.trim());
      toast.success("تم التحقق من الرمز وتسجيل حضور الزبون");
      setQrInput("");
      setCheckInPreview(null);
      await load();
    } catch (reason) { toast.error(reason instanceof Error ? reason.message : "تعذر التحقق من الرمز"); }
    finally { setCheckingIn(false); }
  }

  async function startCamera() {
    const BarcodeDetectorCtor = (window as BarcodeWindow).BarcodeDetector;
    if (!BarcodeDetectorCtor) {
      toast.error("المتصفح لا يدعم مسح QR بالكاميرا؛ يمكنك إدخال الرمز يدوياً.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      setCameraActive(true);
    } catch {
      toast.error("تعذر تشغيل الكاميرا. تحقق من صلاحية الوصول واستخدم HTTPS.");
    }
  }

  function stopCamera() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraActive(false);
  }

  useEffect(() => {
    if (!cameraActive || !videoRef.current) return;
    const Detector = (window as BarcodeWindow).BarcodeDetector;
    if (!Detector) return;
    if (streamRef.current) videoRef.current.srcObject = streamRef.current;
    const detector = new Detector({ formats: ["qr_code"] });
    let active = true;
    let timer = 0;
    const scan = async () => {
      if (!active || !videoRef.current) return;
      try {
        const codes = await detector.detect(videoRef.current);
        if (codes?.[0]?.rawValue) {
          setQrInput(codes[0].rawValue);
          stopCamera();
          void previewCheckIn(codes[0].rawValue);
          return;
        }
      } catch { /* wait for the next camera frame */ }
      timer = window.setTimeout(scan, 450);
    };
    void scan();
    return () => { active = false; window.clearTimeout(timer); };
  }, [cameraActive]);

  useEffect(() => () => streamRef.current?.getTracks().forEach((track) => track.stop()), []);

  async function addTable(event: React.FormEvent) {
    event.preventDefault(); setSavingTable(true);
    try {
      await saveAdminTable(token, tableDraft);
      setTableDraft({ table_code: "", display_name: "", capacity: 2, area_name: "الصالة", sort_order: tables.length + 1 });
      toast.success("تمت إضافة الطاولة");
      await load();
    } catch (reason) { toast.error(reason instanceof Error ? reason.message : "تعذرت إضافة الطاولة"); }
    finally { setSavingTable(false); }
  }

  async function removeTable(table: RestaurantTable) {
    if (!window.confirm(`حذف الطاولة ${table.display_name}؟`)) return;
    try { await deleteAdminTable(token, table.id); await load(); toast.success("تم حذف الطاولة"); }
    catch (reason) { toast.error(reason instanceof Error ? reason.message : "تعذر حذف الطاولة"); }
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <AdminNav />
      <header className="mb-7 flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-sm font-semibold text-primary">إدارة المطعم</p><h1 className="mt-1 text-3xl font-extrabold">الحجوزات والاستقبال</h1><p className="mt-2 text-sm text-muted-foreground">إدارة المواعيد والطاولات والطلبات المسبقة والتحقق من وصول الزبائن.</p></div>
        <Button variant="outline" onClick={() => void load()} disabled={loading}><RefreshCw className="ml-2 size-4" /> تحديث البيانات</Button>
      </header>

      <section className="mb-7 grid gap-3 sm:grid-cols-3">
        <div className="admin-metric-card rounded-xl border bg-card p-4"><div className="text-sm text-muted-foreground">كل الحجوزات</div><div className="mt-2 text-3xl font-extrabold tabular-nums">{reservations.length}</div></div>
        <div className="admin-metric-card rounded-xl border bg-card p-4"><div className="text-sm text-muted-foreground">بانتظار التأكيد</div><div className="mt-2 text-3xl font-extrabold tabular-nums">{reservations.filter((r) => r.status === "pending").length}</div></div>
        <div className="admin-metric-card rounded-xl border bg-card p-4"><div className="text-sm text-muted-foreground">وصلوا إلى المطعم</div><div className="mt-2 text-3xl font-extrabold tabular-nums">{reservations.filter((r) => r.status === "checked_in").length}</div></div>
      </section>

      <section className="mb-7 rounded-2xl border bg-card p-5">
        <div className="mb-4 flex items-center justify-between"><div><h2 className="text-lg font-bold">تأكيد الوصول عبر QR</h2><p className="mt-1 text-xs text-muted-foreground">امسح الرمز من هاتف الزبون أو أدخل محتواه يدوياً.</p></div><QrCode className="size-6 text-primary" /></div>
        <div className="grid gap-4 md:grid-cols-[1fr_280px]">
          <form onSubmit={checkIn} className="space-y-3">
            <Label htmlFor="reservation-qr-value">محتوى رمز QR</Label>
            <Input id="reservation-qr-value" dir="ltr" value={qrInput} onChange={(event) => setQrInput(event.target.value)} placeholder="امسح الرمز أو الصق محتواه هنا" />
            <div className="flex flex-wrap gap-2"><Button type="submit" disabled={checkingIn || previewingQr || !qrInput.trim()}>{previewingQr ? "جارٍ جلب تفاصيل الحجز…" : "عرض تفاصيل الحجز"}</Button><Button type="button" variant="outline" onClick={cameraActive ? stopCamera : () => void startCamera()}>{cameraActive ? <CameraOff className="ml-2 size-4" /> : <Camera className="ml-2 size-4" />}{cameraActive ? "إيقاف الكاميرا" : "فتح الكاميرا"}</Button></div>
          </form>
          <div className="overflow-hidden rounded-xl border bg-black">{cameraActive ? <video ref={videoRef} autoPlay muted playsInline className="aspect-video w-full object-cover" /> : <div className="grid aspect-video place-items-center p-4 text-center text-xs text-muted-foreground">معاينة الكاميرا تظهر هنا عند تشغيل المسح المدعوم من المتصفح.</div>}</div>
        </div>
      </section>

      <section className="mb-7 rounded-2xl border bg-card p-5">
        <h2 className="mb-4 text-lg font-bold">إدارة الطاولات</h2>
        <form onSubmit={addTable} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div><Label htmlFor="table-code">رمز الطاولة</Label><Input id="table-code" value={tableDraft.table_code} onChange={(event) => setTableDraft({ ...tableDraft, table_code: event.target.value })} placeholder="T-01" required /></div>
          <div><Label htmlFor="table-name">اسم الطاولة</Label><Input id="table-name" value={tableDraft.display_name} onChange={(event) => setTableDraft({ ...tableDraft, display_name: event.target.value })} placeholder="طاولة 1" required /></div>
          <div><Label htmlFor="table-capacity">السعة</Label><Input id="table-capacity" type="number" min="1" max="30" value={tableDraft.capacity} onChange={(event) => setTableDraft({ ...tableDraft, capacity: Number(event.target.value) })} /></div>
          <div><Label htmlFor="table-area">الموقع</Label><Input id="table-area" value={tableDraft.area_name} onChange={(event) => setTableDraft({ ...tableDraft, area_name: event.target.value })} /></div>
          <div className="flex items-end"><Button type="submit" disabled={savingTable} className="w-full"><Plus className="ml-2 size-4" /> إضافة طاولة</Button></div>
        </form>
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{tables.map((table) => <div key={table.id} className="flex items-center justify-between gap-2 rounded-lg border p-3"><div><div className="font-semibold">{table.display_name} · {table.table_code}</div><div className="text-xs text-muted-foreground">{table.capacity} مقاعد · {table.area_name || "—"}</div></div><Button type="button" size="sm" variant="ghost" onClick={() => void removeTable(table)}>حذف</Button></div>)}</div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between"><h2 className="text-lg font-bold">طلبات الحجز</h2><span className="text-xs text-muted-foreground">{reservations.length} حجز</span></div>
        {error && <p role="alert" className="rounded-lg border border-destructive/40 p-3 text-sm text-destructive">{error}</p>}
        {loading && <p className="py-8 text-center text-muted-foreground">جارٍ تحميل الحجوزات…</p>}
        {!loading && reservations.length === 0 && <p className="rounded-xl border p-8 text-center text-muted-foreground">لا توجد حجوزات حالياً.</p>}
        {reservations.map((reservation) => <article key={reservation.id} className="rounded-2xl border bg-card p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><div className="flex items-center gap-2"><h3 className="font-bold">حجز #{reservation.reservation_number}</h3><span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs text-primary">{reservation.status}</span></div><p className="mt-2 text-sm">{reservation.customer_name} · <span dir="ltr">{reservation.customer_phone}</span></p><p className="mt-1 text-sm text-muted-foreground">{new Date(reservation.starts_at).toLocaleString("ar-IQ", { dateStyle: "medium", timeStyle: "short" })} · {reservation.party_size} أشخاص</p></div>
            <div className="flex gap-2">{reservation.status === "pending" && <><Button size="sm" disabled={busyId === reservation.id} onClick={() => { setReviewReservation(reservation); setReviewTableId(reservation.table_id || ""); }}><CheckCircle2 className="ml-1 size-4" /> تأكيد</Button><Button size="sm" variant="destructive" disabled={busyId === reservation.id} onClick={() => void update(reservation, "rejected")}>رفض</Button></>}</div>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-[1fr_260px]">
            <div className="rounded-xl bg-muted/40 p-3"><div className="mb-2 text-sm font-semibold">الطعام المختار مسبقاً</div>{reservation.items?.length ? <div className="space-y-1 text-sm">{reservation.items.map((item) => <div key={item.id} className="flex justify-between gap-3"><span>{item.product_name} × {item.quantity}</span><span className="tabular-nums">{formatIQD(Number(item.line_total))}</span></div>)}</div> : <p className="text-sm text-muted-foreground">لا توجد أصناف مسبقة.</p>}<div className="mt-3 border-t pt-2 text-sm font-bold">الإجمالي المسبق: {formatIQD(Number(reservation.preorder_subtotal || 0))}</div></div>
            <div><Label htmlFor={`assign-${reservation.id}`}>تخصيص الطاولة</Label><select id={`assign-${reservation.id}`} value={reservation.table_id || ""} disabled={busyId === reservation.id} onChange={(event) => void assignTable(reservation, event.target.value)} className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3"><option value="">لم تخصص بعد</option>{tables.filter((table) => table.is_active && table.capacity >= reservation.party_size).map((table) => <option key={table.id} value={table.id}>{table.display_name} · {table.capacity} مقاعد</option>)}</select><p className="mt-2 text-xs text-muted-foreground">يمنع الخادم تخصيص طاولة متداخلة زمنياً مع حجز مؤكد آخر.</p></div>
          </div>
        </article>)}
      </section>

      {checkInPreview && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center overflow-y-auto bg-black/75 p-3 sm:p-6" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !checkingIn) setCheckInPreview(null); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="checkin-review-title" className="my-auto max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-2xl border bg-card p-5 shadow-2xl sm:p-7">
            <div className="mb-5 flex items-start justify-between gap-3">
              <div><p className="text-sm font-semibold text-primary">تمت قراءة رمز QR</p><h2 id="checkin-review-title" className="mt-1 text-2xl font-extrabold">مراجعة بيانات الحجز</h2><p className="mt-1 text-sm text-muted-foreground">تحقق من هوية الزبون وموعده قبل تسجيل الوصول.</p></div>
              <Button type="button" variant="outline" disabled={checkingIn} onClick={() => setCheckInPreview(null)}>إغلاق</Button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border p-3"><div className="text-xs text-muted-foreground">اسم الزبون</div><div className="mt-1 font-bold">{checkInPreview.reservation.customer_name || "غير متوفر"}</div></div>
              <div className="rounded-xl border p-3"><div className="text-xs text-muted-foreground">رقم الهاتف</div><div className="mt-1 font-bold" dir="ltr">{checkInPreview.reservation.customer_phone || "غير متوفر"}</div></div>
              <div className="rounded-xl border p-3"><div className="text-xs text-muted-foreground">رقم الحجز</div><div className="mt-1 font-bold">#{checkInPreview.reservation.reservation_number}</div></div>
              <div className="rounded-xl border p-3"><div className="text-xs text-muted-foreground">حالة الحجز</div><div className="mt-1 font-bold">{checkInPreview.reservation.status}</div></div>
              <div className="rounded-xl border p-3"><div className="text-xs text-muted-foreground">موعد الحجز</div><div className="mt-1 font-bold">{new Date(checkInPreview.reservation.starts_at).toLocaleString("ar-IQ", { dateStyle: "full", timeStyle: "short" })}</div></div>
              <div className="rounded-xl border p-3"><div className="text-xs text-muted-foreground">عدد الأشخاص</div><div className="mt-1 font-bold">{checkInPreview.reservation.party_size} أشخاص</div></div>
              <div className="rounded-xl border p-3"><div className="text-xs text-muted-foreground">الطاولة</div><div className="mt-1 font-bold">{checkInPreview.reservation.city_food_restaurant_tables?.display_name || "لم تخصص بعد"}{checkInPreview.reservation.city_food_restaurant_tables?.table_code ? " · " + checkInPreview.reservation.city_food_restaurant_tables.table_code : ""}</div></div>
              <div className="rounded-xl border p-3"><div className="text-xs text-muted-foreground">قيمة الطلب المسبق</div><div className="mt-1 font-bold">{formatIQD(Number(checkInPreview.reservation.preorder_subtotal || 0))}</div></div>
            </div>
            <div className="mt-4 rounded-xl border p-4">
              <h3 className="font-bold">الأصناف المطلوبة مسبقاً</h3>
              {checkInPreview.reservation.items?.length ? <div className="mt-3 space-y-2">{checkInPreview.reservation.items.map((item) => <div key={item.id} className="flex justify-between gap-3 text-sm"><span>{item.product_name} × {item.quantity}</span><span className="font-semibold tabular-nums">{formatIQD(Number(item.line_total))}</span></div>)}</div> : <p className="mt-2 text-sm text-muted-foreground">لا توجد أصناف مسبقة.</p>}
              {checkInPreview.reservation.notes && <p className="mt-3 border-t pt-3 text-sm text-muted-foreground">ملاحظات: {checkInPreview.reservation.notes}</p>}
            </div>
            {!checkInPreview.canCheckIn && <p role="alert" className="mt-4 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">{checkInPreview.reason || "لا يمكن تسجيل الحضور لهذا الحجز."}</p>}
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" disabled={checkingIn} onClick={() => setCheckInPreview(null)}>إلغاء</Button>
              <Button type="button" disabled={!checkInPreview.canCheckIn || checkingIn} onClick={() => void confirmCheckIn()}>{checkingIn ? "جارٍ تسجيل الحضور…" : "تأكيد حضور الزبون"}</Button>
            </div>
          </section>
        </div>
      )}

      {reviewReservation && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/75 p-3 sm:p-6" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setReviewReservation(null); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="reservation-review-title" className="my-auto max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-2xl border bg-card p-5 shadow-2xl sm:p-7">
            <div className="mb-5 flex items-start justify-between gap-3">
              <div><p className="text-sm font-semibold text-primary">مراجعة قبل الاعتماد</p><h2 id="reservation-review-title" className="mt-1 text-2xl font-extrabold">تفاصيل الحجز #{reviewReservation.reservation_number}</h2><p className="mt-1 text-sm text-muted-foreground">راجع بيانات الزبون والموعد والأصناف قبل تأكيد الحجز.</p></div>
              <Button type="button" variant="outline" onClick={() => setReviewReservation(null)}>إغلاق</Button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border p-3"><div className="text-xs text-muted-foreground">اسم الزبون</div><div className="mt-1 font-bold">{reviewReservation.customer_name || "غير متوفر"}</div></div>
              <div className="rounded-xl border p-3"><div className="text-xs text-muted-foreground">رقم الهاتف</div><div className="mt-1 font-bold" dir="ltr">{reviewReservation.customer_phone || "غير متوفر"}</div></div>
              <div className="rounded-xl border p-3"><div className="text-xs text-muted-foreground">موعد الحجز</div><div className="mt-1 font-bold">{new Date(reviewReservation.starts_at).toLocaleString("ar-IQ", { dateStyle: "full", timeStyle: "short" })}</div></div>
              <div className="rounded-xl border p-3"><div className="text-xs text-muted-foreground">عدد الأشخاص</div><div className="mt-1 font-bold">{reviewReservation.party_size} أشخاص</div></div>
              <div className="rounded-xl border p-3"><div className="text-xs text-muted-foreground">رقم الحجز</div><div className="mt-1 font-bold">#{reviewReservation.reservation_number}</div></div>
              <div className="rounded-xl border p-3"><div className="text-xs text-muted-foreground">حالة الطلب</div><div className="mt-1 font-bold">{reviewReservation.status}</div></div>
            </div>
            <div className="mt-4 rounded-xl border p-4">
              <h3 className="font-bold">الأصناف المطلوبة مسبقاً</h3>
              {reviewReservation.items?.length ? <div className="mt-3 space-y-2">{reviewReservation.items.map((item) => <div key={item.id} className="flex justify-between gap-3 text-sm"><span>{item.product_name} × {item.quantity}</span><span className="font-semibold tabular-nums">{formatIQD(Number(item.line_total))}</span></div>)}</div> : <p className="mt-2 text-sm text-muted-foreground">لم يطلب الزبون أصنافاً مسبقة.</p>}
              <div className="mt-3 flex justify-between border-t pt-3 font-extrabold"><span>إجمالي الطلب المسبق</span><span>{formatIQD(Number(reviewReservation.preorder_subtotal || 0))}</span></div>
            </div>
            <div className="mt-4 rounded-xl border p-4">
              <h3 className="font-bold">ملاحظات الزبون</h3>
              <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">{reviewReservation.notes?.trim() || "لا توجد ملاحظات مضافة."}</p>
            </div>
            <div className="mt-4">
              <Label htmlFor="review-reservation-table">تخصيص الطاولة قبل التأكيد</Label>
              <select id="review-reservation-table" value={reviewTableId} onChange={(event) => setReviewTableId(event.target.value)} className="mt-1 h-11 w-full rounded-md border border-input bg-background px-3">
                <option value="">بدون تخصيص طاولة</option>
                {tables.filter((table) => table.is_active && table.capacity >= reviewReservation.party_size).map((table) => <option key={table.id} value={table.id}>{table.display_name} · {table.table_code} · {table.capacity} مقاعد</option>)}
              </select>
              <p className="mt-2 text-xs text-muted-foreground">سيعيد الخادم التحقق من سعة الطاولة وعدم تعارض الموعد قبل اعتماد الحجز.</p>
            </div>
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="destructive" disabled={busyId === reviewReservation.id} onClick={async () => { const ok = await update(reviewReservation, "rejected"); if (ok) setReviewReservation(null); }}>رفض الحجز</Button>
              <Button type="button" disabled={busyId === reviewReservation.id} onClick={async () => { const ok = await update(reviewReservation, "confirmed", reviewTableId); if (ok) setReviewReservation(null); }}><CheckCircle2 className="ml-2 size-4" />{busyId === reviewReservation.id ? "جارٍ التنفيذ…" : "تأكيد الحجز وإصدار QR"}</Button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
