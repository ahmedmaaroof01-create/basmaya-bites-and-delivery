import { createFileRoute } from "@tanstack/react-router";
import { Fragment, useEffect, useMemo, useState } from "react";
import { Download, RefreshCw } from "lucide-react";
import { AdminGate } from "@/components/AdminGate";
import { AdminNav } from "@/components/AdminNav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { adminRequest, getAdminAccessToken } from "@/lib/supabase-api";

type FinanceItem = { product_name: string; unit_price: number; quantity: number; selected_options: unknown; line_total: number };
type FinanceOrder = {
  id: string; order_number: number; customer_name: string; customer_phone: string; address_text: string;
  building_letter?: string; building_number?: string; apartment_number?: string; customer_note?: string; admin_note?: string;
  status: string; subtotal: number; delivery_fee: number; discount: number; total: number; created_at: string;
  payment_status: "paid" | "unpaid" | "refunded" | string; payment_method: string; source: string; items: FinanceItem[];
};
type Expense = { id: string; amount_iqd: number; category: string; description: string; expense_date: string; payment_method: string };
type Finance = {
  from: string; to: string; totalOrders: number; totalOrderValue: number; paidOrders: number; paidRevenue: number;
  unpaidOrders: number; unpaidRevenue: number; refundedOrders: number; refundedRevenue: number;
  deliveredOrders: number; deliveredRevenue: number; outstandingRevenue: number; expenseTotal: number;
  operatingBalance: number; orders: FinanceOrder[]; expenses: Expense[];
};
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Baghdad" }).format(new Date());
const money = (value: number) => Number(value || 0).toLocaleString("en-US") + " د.ع";
const dateTime = (value: string) => new Intl.DateTimeFormat("ar-IQ", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Baghdad" }).format(new Date(value));
const statusLabel: Record<string, string> = { pending: "بانتظار التأكيد", confirmed: "مؤكد", preparing: "قيد التحضير", out_for_delivery: "خرج للتوصيل", delivered: "مسلّم", rejected: "مرفوض", cancelled: "ملغي", modified: "معدّل" };
const paymentLabel: Record<string, string> = { paid: "مدفوع", unpaid: "غير مدفوع", refunded: "مسترجع" };
const xmlEscape = (value: unknown) => String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
const cell = (value: unknown, type: "String" | "Number" = "String") => `<Cell><Data ss:Type="${type}">${xmlEscape(value)}</Data></Cell>`;
const row = (values: unknown[]) => `<Row>${values.map((value) => typeof value === "number" ? cell(value, "Number") : cell(value)).join("")}</Row>`;
function workbookXml(report: Finance) {
  const orderRows = [
    row(["رقم الطلب","التاريخ","العميل","الهاتف","العنوان","حالة الطلب","حالة الدفع","طريقة الدفع","المجموع الفرعي","التوصيل","الخصم","الإجمالي","المصدر","ملاحظات العميل","ملاحظات الإدارة"]),
    ...report.orders.map((o) => row([o.order_number,dateTime(o.created_at),o.customer_name,o.customer_phone,o.address_text,statusLabel[o.status] || o.status,paymentLabel[o.payment_status] || o.payment_status,o.payment_method,Number(o.subtotal),Number(o.delivery_fee),Number(o.discount),Number(o.total),o.source,o.customer_note || "",o.admin_note || ""]))
  ].join("");
  const itemRows = [
    row(["رقم الطلب","اسم المنتج","الكمية","سعر الوحدة","الإجمالي","الخيارات"]),
    ...report.orders.flatMap((o) => (o.items || []).map((item) => row([o.order_number,item.product_name,item.quantity,Number(item.unit_price),Number(item.line_total),JSON.stringify(item.selected_options || [])])))
  ].join("");
  const expenseRows = [
    row(["التاريخ","التصنيف","البيان","طريقة الدفع","المبلغ"]),
    ...report.expenses.map((e) => row([e.expense_date,e.category,e.description,e.payment_method,Number(e.amount_iqd)]))
  ].join("");
  const summaryRows = [
    row(["المؤشر","القيمة"]),
    row(["الفترة من",report.from]),row(["الفترة إلى",report.to]),row(["عدد الطلبات",report.totalOrders]),
    row(["قيمة كل الطلبات",report.totalOrderValue]),row(["عدد الطلبات المدفوعة",report.paidOrders]),
    row(["إجمالي المدفوع",report.paidRevenue]),row(["عدد الطلبات غير المدفوعة",report.unpaidOrders]),
    row(["إجمالي غير المدفوع",report.unpaidRevenue]),row(["عدد الطلبات المسترجعة",report.refundedOrders]),
    row(["إجمالي المسترجع",report.refundedRevenue]),row(["طلبات مسلّمة",report.deliveredOrders]),
    row(["إيراد الطلبات المسلّمة",report.deliveredRevenue]),row(["المبالغ المستحقة من الطلبات المسلّمة",report.outstandingRevenue]),
    row(["المصروفات",report.expenseTotal]),row(["الرصيد التشغيلي التقديري",report.operatingBalance])
  ].join("");
  const sheet = (name: string, rows: string) => `<Worksheet ss:Name="${name}"><Table>${rows}</Table></Worksheet>`;
  return `<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">${sheet("ملخص مالي",summaryRows)}${sheet("الطلبات",orderRows)}${sheet("تفاصيل المنتجات",itemRows)}${sheet("المصروفات",expenseRows)}</Workbook>`;
}

export const Route = createFileRoute("/admin/finance")({
  head: () => ({ meta: [{ title: "التقارير المالية | مطعمكم" }, { name: "robots", content: "noindex" }] }),
  component: () => <AdminGate><FinanceCenter /></AdminGate>,
});

function FinanceCenter() {
  const token = getAdminAccessToken();
  const [from, setFrom] = useState(`${today.slice(0,7)}-01`);
  const [to, setTo] = useState(today);
  const [report, setReport] = useState<Finance | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [expanded, setExpanded] = useState<string[]>([]);
  async function load() {
    if (!from || !to || from > to) { setError("تحقق من نطاق التاريخ: تاريخ البداية يجب ألا يتجاوز تاريخ النهاية."); return; }
    setLoading(true); setError("");
    try {
      const result = await adminRequest<Finance>(`admin/finance?from=${from}&to=${to}`, "GET", undefined, token);
      setReport(result); setExpanded([]);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "تعذر تحميل التقرير المالي"); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);
  const shownOrders = useMemo(() => (report?.orders || []).filter((o) => paymentFilter === "all" || o.payment_status === paymentFilter), [report, paymentFilter]);
  const reconciliation = useMemo(() => {
    const orders = report?.orders || [];
    const rows = orders.map((order) => {
      const itemsTotal = (order.items || []).reduce((sum, item) => sum + Number(item.line_total || 0), 0);
      const expectedTotal = Number(order.subtotal || 0) + Number(order.delivery_fee || 0) - Number(order.discount || 0);
      const itemsDelta = itemsTotal - Number(order.subtotal || 0);
      const totalDelta = expectedTotal - Number(order.total || 0);
      const flags: string[] = [];
      if (itemsDelta !== 0) flags.push("مجموع المنتجات لا يطابق المجموع الفرعي");
      if (totalDelta !== 0) flags.push("الإجمالي النهائي لا يطابق المعادلة");
      if (order.status === "delivered" && order.payment_status === "unpaid") flags.push("تم التوصيل دون تسجيل الدفع");
      if (order.payment_status === "paid" && order.status !== "delivered") flags.push("مسجل كمدفوع قبل اكتمال التسليم");
      return { order, itemsTotal, expectedTotal, itemsDelta, totalDelta, flags };
    });
    return {
      rows,
      itemsValue: rows.reduce((sum, row) => sum + row.itemsTotal, 0),
      deliveryValue: orders.reduce((sum, order) => sum + Number(order.delivery_fee || 0), 0),
      discountValue: orders.reduce((sum, order) => sum + Number(order.discount || 0), 0),
      accountingIssues: rows.filter((row) => row.itemsDelta !== 0 || row.totalDelta !== 0),
      collectionIssues: rows.filter((row) => row.order.status === "delivered" && row.order.payment_status === "unpaid"),
      deliveryIssues: rows.filter((row) => row.order.payment_status === "paid" && row.order.status !== "delivered"),
    };
  }, [report]);

  function exportExcel() {
    if (!report) return;
    const blob = new Blob(["\uFEFF", workbookXml(report)], { type: "application/vnd.ms-excel;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url; anchor.download = `مطعمكم-تقرير-مالي-${report.from}-الى-${report.to}.xls`;
    document.body.appendChild(anchor); anchor.click(); anchor.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function toggleOrder(id: string) { setExpanded((current) => current.includes(id) ? current.filter((x) => x !== id) : [...current, id]); }
  const stats = report ? [
    ["قيمة جميع الطلبات", report.totalOrderValue], ["المبالغ المدفوعة", report.paidRevenue],
    ["المبالغ غير المدفوعة", report.unpaidRevenue], ["المبالغ المسترجعة", report.refundedRevenue],
    ["إيراد الطلبات المسلّمة", report.deliveredRevenue], ["المبالغ المستحقة من المسلّم", report.outstandingRevenue],
    ["المصروفات", report.expenseTotal], ["الرصيد التشغيلي التقديري", report.operatingBalance],
  ] as [string, number][] : [];
  return <div className="mx-auto max-w-6xl px-4 py-8" dir="rtl">
    <h1 className="mb-2 text-2xl font-bold">المركز المالي والتقارير</h1>
    <p className="mb-4 text-sm text-muted-foreground">تقارير المبيعات والتحصيل والطلبات والمصروفات وفق توقيت بغداد.</p>
    <AdminNav />
    <section className="mb-5 rounded-xl border bg-card p-4">
      <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div><Label htmlFor="finance-from">من تاريخ</Label><Input id="finance-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
        <div><Label htmlFor="finance-to">إلى تاريخ</Label><Input id="finance-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
        <Button type="button" onClick={() => void load()} disabled={loading}><RefreshCw className="ml-2 size-4"/>{loading ? "جارٍ التحديث…" : "تحديث التقرير"}</Button>
        <Button type="button" variant="outline" onClick={exportExcel} disabled={!report || loading}><Download className="ml-2 size-4"/>تصدير Excel</Button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={() => { setFrom(today); setTo(today); }}>تقرير اليوم</Button>
        <Button size="sm" variant="outline" onClick={() => { setFrom(`${today.slice(0,7)}-01`); setTo(today); }}>هذا الشهر</Button>
      </div>
      {error && <p role="alert" className="mt-3 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
    </section>
    {report && <>
      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(([label,value]) => <div key={label} className="rounded-xl border bg-card p-4"><div className="text-sm text-muted-foreground">{label}</div><div className="mt-1 text-xl font-extrabold">{money(value)}</div></div>)}
      </div>
      <section className="mb-6 rounded-xl border bg-card p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div><h2 className="text-lg font-bold">المطابقة المالية والرقابة على الطلبات</h2><p className="text-sm text-muted-foreground">مطابقة عناصر المنتجات مع المجموع الفرعي والإجمالي، ومراجعة الدفع مقابل حالة التسليم.</p></div>
          <span className={reconciliation.accountingIssues.length === 0 ? "rounded-full bg-emerald-500/10 px-3 py-1 text-sm text-emerald-700" : "rounded-full bg-destructive/10 px-3 py-1 text-sm text-destructive"}>{reconciliation.accountingIssues.length === 0 ? "لا توجد فروقات حسابية" : `${reconciliation.accountingIssues.length} فروقات حسابية`}</span>
        </div>
        <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg bg-muted/50 p-3"><div className="text-xs text-muted-foreground">قيمة المنتجات حسب العناصر</div><div className="mt-1 font-bold">{money(reconciliation.itemsValue)}</div></div>
          <div className="rounded-lg bg-muted/50 p-3"><div className="text-xs text-muted-foreground">رسوم التوصيل</div><div className="mt-1 font-bold">{money(reconciliation.deliveryValue)}</div></div>
          <div className="rounded-lg bg-muted/50 p-3"><div className="text-xs text-muted-foreground">الخصومات</div><div className="mt-1 font-bold">{money(reconciliation.discountValue)}</div></div>
          <div className="rounded-lg bg-muted/50 p-3"><div className="text-xs text-muted-foreground">مطابقة التحصيل والتسليم</div><div className="mt-1 font-bold">{reconciliation.collectionIssues.length} غير محصّل · {reconciliation.deliveryIssues.length} مدفوع غير مسلّم</div></div>
        </div>
        {reconciliation.rows.some((row) => row.flags.length > 0) ? <div className="space-y-2">
          {reconciliation.rows.filter((row) => row.flags.length > 0).map(({ order, itemsTotal, expectedTotal, itemsDelta, totalDelta, flags }) => <div key={order.id} className="rounded-lg border p-3">
            <div className="flex flex-wrap items-center justify-between gap-2"><strong>الطلب #{order.order_number}</strong><span className="text-sm font-semibold">{money(order.total)}</span></div>
            <div className="mt-1 text-sm text-muted-foreground">المنتجات: {money(itemsTotal)} · المجموع الفرعي: {money(Number(order.subtotal))} · الإجمالي المتوقع: {money(expectedTotal)}</div>
            <div className="mt-2 flex flex-wrap gap-2">{flags.map((flag) => <span key={flag} className="rounded-md bg-amber-500/10 px-2 py-1 text-xs text-amber-800">{flag}</span>)}</div>
            {(itemsDelta !== 0 || totalDelta !== 0) && <div className="mt-2 text-xs text-destructive">فرق المنتجات: {money(itemsDelta)} · فرق الإجمالي: {money(totalDelta)}</div>}
          </div>)}
        </div> : <p className="rounded-lg bg-emerald-500/10 p-3 text-sm text-emerald-800">كل الطلبات في الفترة متطابقة حسابياً، ولا توجد حالات دفع/تسليم تستدعي التنبيه.</p>}
        <p className="mt-3 text-xs text-muted-foreground">حالة «مدفوع» تعني أن الدفع مسجل في النظام، ولا تثبت وحدها استلام النقد فعلياً. لا تُعدّل هذه المطابقة بيانات الطلبات أو حالات الدفع.</p>
      </section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold">سجل الطلبات ({shownOrders.length} من {report.orders.length})</h2>
        <div className="flex flex-wrap gap-2">
          {[[ "all","الكل" ],["paid","مدفوع"],["unpaid","غير مدفوع"],["refunded","مسترجع"]].map(([value,label]) => <Button key={value} size="sm" variant={paymentFilter === value ? "default" : "outline"} onClick={() => setPaymentFilter(value)}>{label}</Button>)}
        </div>
      </div>
      <div className="overflow-x-auto rounded-xl border bg-card">
        <table className="w-full min-w-[900px] text-sm">
          <thead className="bg-muted text-right"><tr>{["الطلب / العميل","التاريخ","حالة الطلب","الدفع","الفرعي","التوصيل","الخصم","الإجمالي","التفاصيل"].map((x) => <th key={x} className="p-3">{x}</th>)}</tr></thead>
          <tbody>{shownOrders.map((o) => <Fragment key={o.id}><tr className="border-t">
            <td className="p-3"><b>#{o.order_number}</b><div>{o.customer_name}</div><div dir="ltr" className="text-xs text-muted-foreground">{o.customer_phone}</div></td>
            <td className="whitespace-nowrap p-3">{dateTime(o.created_at)}</td>
            <td className="p-3">{statusLabel[o.status] || o.status}</td>
            <td className="p-3">{paymentLabel[o.payment_status] || o.payment_status}</td>
            <td className="p-3">{money(Number(o.subtotal))}</td><td className="p-3">{money(Number(o.delivery_fee))}</td>
            <td className="p-3">{money(Number(o.discount))}</td><td className="p-3 font-bold">{money(Number(o.total))}</td>
            <td className="p-3"><Button size="sm" variant="outline" onClick={() => toggleOrder(o.id)}>{expanded.includes(o.id) ? "إخفاء" : "عرض"}</Button></td>
          </tr>{expanded.includes(o.id) && <tr key={o.id + "-details"} className="border-t bg-muted/30"><td colSpan={9} className="p-4">
            <div className="mb-2 grid gap-2 sm:grid-cols-2"><div>العنوان: {o.address_text || "—"}</div><div>طريقة الدفع: {o.payment_method || "—"}</div><div>العمارة: {[o.building_letter,o.building_number].filter(Boolean).join(" / ") || "—"} · الشقة: {o.apartment_number || "—"}</div><div>ملاحظة العميل: {o.customer_note || "—"}</div><div>ملاحظة الإدارة: {o.admin_note || "—"}</div><div>المصدر: {o.source || "—"}</div></div>
            <div className="overflow-x-auto rounded-lg border"><table className="w-full text-sm"><thead className="bg-muted text-right"><tr><th className="p-2">المنتج</th><th className="p-2">الكمية</th><th className="p-2">سعر الوحدة</th><th className="p-2">الخيارات</th><th className="p-2">الإجمالي</th></tr></thead><tbody>{(o.items || []).map((item,i) => <tr key={i} className="border-t"><td className="p-2">{item.product_name}</td><td className="p-2">{item.quantity}</td><td className="p-2">{money(Number(item.unit_price))}</td><td className="p-2">{JSON.stringify(item.selected_options || [])}</td><td className="p-2 font-semibold">{money(Number(item.line_total))}</td></tr>)}</tbody></table>{!o.items?.length && <p className="p-3 text-center text-muted-foreground">لا توجد تفاصيل منتجات مسجلة لهذا الطلب.</p>}</div>
          </td></tr>}</Fragment>)}</tbody>
        </table>
        {!shownOrders.length && <p className="p-8 text-center text-muted-foreground">لا توجد طلبات في هذا النطاق أو هذا التصنيف.</p>}
      </div>
      <section className="mt-6 rounded-xl border bg-card p-4"><h2 className="mb-3 font-bold">المصروفات المسجلة ({report.expenses.length})</h2><div className="overflow-x-auto"><table className="w-full text-sm"><thead className="bg-muted text-right"><tr><th className="p-2">التاريخ</th><th className="p-2">التصنيف</th><th className="p-2">البيان</th><th className="p-2">طريقة الدفع</th><th className="p-2">المبلغ</th></tr></thead><tbody>{report.expenses.map((e) => <tr key={e.id} className="border-t"><td className="p-2">{e.expense_date}</td><td className="p-2">{e.category}</td><td className="p-2">{e.description || "—"}</td><td className="p-2">{e.payment_method}</td><td className="p-2 font-semibold">{money(Number(e.amount_iqd))}</td></tr>)}</tbody></table></div></section>
      <p className="mt-4 text-xs text-muted-foreground">الرصيد التشغيلي تقديري وليس صافي ربح محاسبي. التقرير يضم كل الطلبات ضمن الفترة، بينما الإيراد التشغيلي يُحسب وفق حالات الدفع والتسليم كما هي مسجلة. ملف Excel يحتوي أربع أوراق: الملخص المالي، الطلبات، تفاصيل المنتجات، المصروفات.</p>
    </>}
  </div>;
}
