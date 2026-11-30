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
import { getAdminAccessToken, loadAdminReservations, loadAdminTables, updateAdminReservation, adminCheckInReservation, saveAdminTable, deleteAdminTable, type ReservationRecord } from "@/lib/supabase-api";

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
  const [tableDraft, setTableDraft] = useState({ table_code: "", display_name: "", capacity: 2, area_name: "الصالة", sort_order: 0 });
  const [savingTable, setSavingTable] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState(false);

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

  async function update(reservation: ReservationRecord, status: string) {
    setBusyId(reservation.id);
    try {
      const result = await updateAdminReservation(token, { id: reservation.id, status });
      if (result.qrPayload) setQrInput(result.qrPayload);
      toast.success(status === "confirmed" ? "تم تأكيد الحجز وإصدار رمز QR" : "تم تحديث حالة الحجز");
      await load();
    } catch (reason) { toast.error(reason instanceof Error ? reason.message : "تعذر تحديث الحجز"); }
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

  async function checkIn(event: React.FormEvent) {
    event.preventDefault();
    if (!qrInput.trim()) return;
    setCheckingIn(true);
    try {
      await adminCheckInReservation(token, qrInput.trim());
      toast.success("تم التحقق من الرمز وتسجيل حضور الزبون");
      setQrInput("");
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
          toast.success("تمت قراءة رمز QR؛ اضغط تأكيد الحضور");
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
            <div className="flex flex-wrap gap-2"><Button type="submit" disabled={checkingIn || !qrInput.trim()}>{checkingIn ? "جارٍ التحقق…" : "تأكيد حضور الزبون"}</Button><Button type="button" variant="outline" onClick={cameraActive ? stopCamera : () => void startCamera()}>{cameraActive ? <CameraOff className="ml-2 size-4" /> : <Camera className="ml-2 size-4" />}{cameraActive ? "إيقاف الكاميرا" : "فتح الكاميرا"}</Button></div>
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
            <div className="flex gap-2">{reservation.status === "pending" && <><Button size="sm" disabled={busyId === reservation.id} onClick={() => void update(reservation, "confirmed")}><CheckCircle2 className="ml-1 size-4" /> تأكيد</Button><Button size="sm" variant="destructive" disabled={busyId === reservation.id} onClick={() => void update(reservation, "rejected")}>رفض</Button></>}</div>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-[1fr_260px]">
            <div className="rounded-xl bg-muted/40 p-3"><div className="mb-2 text-sm font-semibold">الطعام المختار مسبقاً</div>{reservation.items?.length ? <div className="space-y-1 text-sm">{reservation.items.map((item) => <div key={item.id} className="flex justify-between gap-3"><span>{item.product_name} × {item.quantity}</span><span className="tabular-nums">{formatIQD(Number(item.line_total))}</span></div>)}</div> : <p className="text-sm text-muted-foreground">لا توجد أصناف مسبقة.</p>}<div className="mt-3 border-t pt-2 text-sm font-bold">الإجمالي المسبق: {formatIQD(Number(reservation.preorder_subtotal || 0))}</div></div>
            <div><Label htmlFor={`assign-${reservation.id}`}>تخصيص الطاولة</Label><select id={`assign-${reservation.id}`} value={reservation.table_id || ""} disabled={busyId === reservation.id} onChange={(event) => void assignTable(reservation, event.target.value)} className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3"><option value="">لم تخصص بعد</option>{tables.filter((table) => table.is_active && table.capacity >= reservation.party_size).map((table) => <option key={table.id} value={table.id}>{table.display_name} · {table.capacity} مقاعد</option>)}</select><p className="mt-2 text-xs text-muted-foreground">يمنع الخادم تخصيص طاولة متداخلة زمنياً مع حجز مؤكد آخر.</p></div>
          </div>
        </article>)}
      </section>
    </main>
  );
}
