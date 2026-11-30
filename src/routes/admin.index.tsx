import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { AdminGate } from "@/components/AdminGate";
import { AdminNav } from "@/components/AdminNav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatIQD } from "@/lib/pricing";
import { adminRequest, getAdminAccessToken } from "@/lib/supabase-api";
import { actions } from "@/lib/store";
import { PushNotificationSettings } from "@/components/PushNotificationSettings";

type Product = {
  id: string; category_id: string; category_slug?: string; name_ar: string;
  description_ar?: string; price_iqd: number; large_price_iqd?: number | null;
  is_available: boolean; image_path?: string | null; sort_order?: number;
};
type Category = { id: string; slug: string; name_ar: string; icon_emoji?: string; sort_order?: number; is_active?: boolean };
type AdminNotification = { id: string; order_id?: string | null; title_ar: string; body_ar: string; is_read: boolean; created_at: string };
type DeliveryArea = { id: string; name_ar: string; city_section?: string; delivery_fee: number; minimum_order: number; estimated_minutes: number; is_active: boolean; sort_order: number };
type Expense = { id: string; amount_iqd: number; category: string; description: string; expense_date: string; payment_method: string };
type FinanceOrder = { id: string; order_number: number; customer_name: string; status: string; subtotal: number; delivery_fee: number; discount: number; total: number; created_at: string; payment_status: string; source: string };
type Finance = { deliveredOrders: number; deliveredRevenue: number; paidRevenue: number; refundedRevenue: number; outstandingRevenue: number; expenseTotal: number; operatingBalance: number; orders: FinanceOrder[]; expenses: Expense[] };
const baghdadToday = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Baghdad" }).format(new Date());
type Stats = { totalOrders: number; todayOrders: number; pending: number; todayRevenue: number };
const blank: Omit<Product, "id"> = { category_id: "", name_ar: "", description_ar: "", price_iqd: 0, large_price_iqd: null, is_available: true, image_path: "", sort_order: 0 };

export const Route = createFileRoute("/admin/")({
  head: () => ({ meta: [
    { title: "إدارة القائمة | مطعمكم" },
    { property: "og:title", content: "إدارة القائمة | مطعمكم بسماية" },
    { property: "og:description", content: "إدارة قائمة مطعمكم وإعدادات التوصيل في بسماية." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "description", content: "إدارة قائمة مطعمكم وإعدادات التوصيل في بسماية." },
    { name: "robots", content: "noindex" },
  ] }),
  component: () => <AdminGate><AdminMenu /></AdminGate>,
});

function AdminMenu() {
  const token = getAdminAccessToken();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [stats, setStats] = useState<Stats>({ totalOrders: 0, todayOrders: 0, pending: 0, todayRevenue: 0 });
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState<Omit<Product, "id">>(blank);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState({ restaurant_name: "مطعمكم", support_phone: "", address: "بسماية", opening_hours: "", logo_url: "", delivery_fee_iqd: 1000, free_delivery_threshold_iqd: 30000, minimum_order_iqd: 0 });
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [areas, setAreas] = useState<DeliveryArea[]>([]);
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [areaDraft, setAreaDraft] = useState({ id: "", name_ar: "", city_section: "مدينة بسماية", delivery_fee: 1000, minimum_order: 0, estimated_minutes: 30, is_active: true, sort_order: 0 });
  const [areaSaving, setAreaSaving] = useState(false);
  const [categoryDraft, setCategoryDraft] = useState({ id: "", name_ar: "", slug: "", icon_emoji: "🍽️", sort_order: 0, is_active: true });
  const [categorySaving, setCategorySaving] = useState(false);
  const [finance, setFinance] = useState<Finance>({ deliveredOrders: 0, deliveredRevenue: 0, paidRevenue: 0, refundedRevenue: 0, outstandingRevenue: 0, expenseTotal: 0, operatingBalance: 0, orders: [], expenses: [] });
  const [financeFrom, setFinanceFrom] = useState(`${baghdadToday.slice(0, 7)}-01`);
  const [financeTo, setFinanceTo] = useState(baghdadToday);
  const [expenseDraft, setExpenseDraft] = useState({ amount_iqd: 0, category: "تشغيل", description: "", expense_date: baghdadToday, payment_method: "cash" });
  const [expenseSaving, setExpenseSaving] = useState(false);


  async function load() {
    setLoading(true); setError("");
    try {
      const [p, c, s, config, financeData, areaData, notificationData] = await Promise.all([
        adminRequest<{ products: Product[] }>("admin/products", "GET", undefined, token),
        adminRequest<{ categories: Category[] }>("admin/categories", "GET", undefined, token),
        adminRequest<Stats>("admin/stats", "GET", undefined, token),
        adminRequest<{ settings: { key: string; value: unknown }[] }>("admin/settings", "GET", undefined, token),
        adminRequest<Finance>(`admin/finance?from=${financeFrom}&to=${financeTo}`, "GET", undefined, token),
        adminRequest<{ areas: DeliveryArea[] }>("admin/delivery-areas", "GET", undefined, token),
        adminRequest<{ notifications: AdminNotification[] }>("admin/notifications", "GET", undefined, token),
      ]);
      setProducts(p.products || []);
      setCategories(c.categories || []);
      setStats(s);
      setFinance(financeData);
      setAreas(areaData.areas || []);
      setNotifications(notificationData.notifications || []);
      const values = Object.fromEntries((config.settings || []).map((item) => [item.key, item.value]));
      setSettings({
        restaurant_name: String(values["restaurant_name"] || "مطعمكم"),
        support_phone: String(values["support_phone"] || ""),
        address: String(values["address"] || "بسماية"),
        opening_hours: String(values["opening_hours"] || ""),
        logo_url: String(values["logo_url"] || ""),
        delivery_fee_iqd: Number(values["delivery_fee_iqd"] || 0),
        free_delivery_threshold_iqd: Number(values["free_delivery_threshold_iqd"] || 0),
        minimum_order_iqd: Number(values["minimum_order_iqd"] || 0),
      });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "تعذر تحميل بيانات الإدارة");
    } finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);

  function openNew() {
    setEditing(null);
    setForm({ ...blank, category_id: categories[0]?.id || "" });
  }
  function openEdit(product: Product) {
    setEditing(product);
    setForm({
      category_id: product.category_id, name_ar: product.name_ar,
      description_ar: product.description_ar || "", price_iqd: Number(product.price_iqd),
      large_price_iqd: product.large_price_iqd == null ? null : Number(product.large_price_iqd),
      is_available: product.is_available, image_path: product.image_path || "", sort_order: product.sort_order || 0,
    });
  }
  async function save(event: React.FormEvent) {
    event.preventDefault(); setSaving(true); setError("");
    try {
      await adminRequest("admin/products", editing ? "PATCH" : "POST", editing ? { ...form, id: editing.id } : form, token);
      setEditing(null); setForm(blank); await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "تعذر حفظ المنتج");
    } finally { setSaving(false); }
  }
  async function saveSettings(event: React.FormEvent) {
    event.preventDefault(); setSettingsSaving(true); setError("");
    try {
      await adminRequest("admin/settings", "PATCH", {
        restaurant_name: settings.restaurant_name.trim(),
        support_phone: settings.support_phone.trim(),
        address: settings.address.trim(),
        opening_hours: settings.opening_hours.trim(),
        logo_url: settings.logo_url.trim(),
        delivery_fee_iqd: Number(settings.delivery_fee_iqd),
        free_delivery_threshold_iqd: Number(settings.free_delivery_threshold_iqd),
        minimum_order_iqd: Number(settings.minimum_order_iqd),
      }, token);
      await actions.loadCatalog();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "تعذر حفظ إعدادات المطعم");
    } finally { setSettingsSaving(false); }
  }


  async function markNotificationRead(notification: AdminNotification) {
    try { await adminRequest("admin/notification-read", "PATCH", { id: notification.id }, token); await load(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "تعذر تحديث الإشعار"); }
  }
  async function saveArea(event: React.FormEvent) {
    event.preventDefault(); setAreaSaving(true); setError("");
    try {
      const payload = { name_ar: areaDraft.name_ar.trim(), city_section: areaDraft.city_section.trim(), delivery_fee: Number(areaDraft.delivery_fee), minimum_order: Number(areaDraft.minimum_order), estimated_minutes: Number(areaDraft.estimated_minutes), is_active: areaDraft.is_active, sort_order: Number(areaDraft.sort_order) };
      await adminRequest("admin/delivery-areas", areaDraft.id ? "PATCH" : "POST", areaDraft.id ? { ...payload, id: areaDraft.id } : payload, token);
      setAreaDraft({ id: "", name_ar: "", city_section: "مدينة بسماية", delivery_fee: 1000, minimum_order: 0, estimated_minutes: 30, is_active: true, sort_order: areas.length + 1 });
      await load();
      await actions.loadCatalog();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "تعذر حفظ منطقة التوصيل"); }
    finally { setAreaSaving(false); }
  }
  function editArea(area: DeliveryArea) {
    setAreaDraft({ id: area.id, name_ar: area.name_ar, city_section: area.city_section || "", delivery_fee: Number(area.delivery_fee), minimum_order: Number(area.minimum_order), estimated_minutes: Number(area.estimated_minutes || 30), is_active: area.is_active, sort_order: area.sort_order || 0 });
    document.getElementById("delivery-areas")?.scrollIntoView({ behavior: "smooth" });
  }
  async function deleteArea(area: DeliveryArea) {
    if (!window.confirm(`حذف منطقة التوصيل «${area.name_ar}»؟`)) return;
    try { await adminRequest("admin/delivery-areas", "DELETE", { id: area.id }, token); await load(); await actions.loadCatalog(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "تعذر حذف المنطقة"); }
  }
  async function saveCategory(event: React.FormEvent) {
    event.preventDefault(); setCategorySaving(true); setError("");
    try {
      const payload = { name_ar: categoryDraft.name_ar.trim(), slug: categoryDraft.slug.trim() || categoryDraft.name_ar.trim(), icon_emoji: categoryDraft.icon_emoji.trim() || "🍽️", sort_order: Number(categoryDraft.sort_order), is_active: categoryDraft.is_active };
      await adminRequest("admin/categories", categoryDraft.id ? "PATCH" : "POST", categoryDraft.id ? { ...payload, id: categoryDraft.id } : payload, token);
      setCategoryDraft({ id: "", name_ar: "", slug: "", icon_emoji: "🍽️", sort_order: categories.length + 1, is_active: true });
      await load();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "تعذر حفظ القسم"); }
    finally { setCategorySaving(false); }
  }
  function editCategory(category: Category) {
    setCategoryDraft({ id: category.id, name_ar: category.name_ar, slug: category.slug, icon_emoji: category.icon_emoji || "🍽️", sort_order: category.sort_order || 0, is_active: category.is_active !== false });
    document.getElementById("categories")?.scrollIntoView({ behavior: "smooth" });
  }
  async function toggleCategory(category: Category, active: boolean) {
    try { await adminRequest("admin/categories", "PATCH", { id: category.id, name_ar: category.name_ar, slug: category.slug, icon_emoji: category.icon_emoji || "🍽️", sort_order: category.sort_order || 0, is_active: active }, token); await load(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "تعذر تحديث القسم"); }
  }
  async function deleteCategory(category: Category) {
    if (!window.confirm(`حذف القسم «${category.name_ar}»؟ يجب نقل منتجاته أولاً إن كانت مرتبطة به.`)) return;
    try { await adminRequest("admin/categories", "DELETE", { id: category.id }, token); await load(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "تعذر حذف القسم؛ تحقق من المنتجات المرتبطة به"); }
  }
  async function saveExpense(event: React.FormEvent) {
    event.preventDefault(); setExpenseSaving(true); setError("");
    try {
      await adminRequest("admin/finance", "POST", expenseDraft, token);
      setExpenseDraft({ ...expenseDraft, amount_iqd: 0, description: "" });
      await load();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "تعذر تسجيل المصروف"); }
    finally { setExpenseSaving(false); }
  }
  async function deleteExpense(expense: Expense) {
    if (!window.confirm(`حذف المصروف ${formatIQD(Number(expense.amount_iqd))}؟`)) return;
    try { await adminRequest("admin/finance", "DELETE", { id: expense.id }, token); await load(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "تعذر حذف المصروف"); }
  }


  async function remove(product: Product) {
    if (!window.confirm(`حذف المنتج «${product.name_ar}»؟`)) return;
    try {
      await adminRequest("admin/products", "DELETE", { id: product.id }, token);
      await load();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "تعذر حذف المنتج"); }
  }
  async function toggle(product: Product, available: boolean) {
    try {
      await adminRequest("admin/products", "PATCH", {
        id: product.id, name_ar: product.name_ar, description_ar: product.description_ar,
        price_iqd: product.price_iqd, large_price_iqd: product.large_price_iqd,
        is_available: available, image_path: product.image_path, category_id: product.category_id,
        sort_order: product.sort_order,
      }, token);
      await load();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "تعذر تحديث التوفر"); }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="mb-4 text-2xl font-bold">إدارة مطعمكم</h1>
      <AdminNav />
      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="إجمالي الطلبات" value={String(stats.totalOrders)} />
        <Stat label="طلبات اليوم" value={String(stats.todayOrders)} />
        <Stat label="بانتظار التأكيد" value={String(stats.pending)} />
        <Stat label="إيراد الطلبات المسلّمة اليوم" value={formatIQD(stats.todayRevenue)} />
      </div>
      <section className="mb-8 border-y py-5">
        <h2 className="mb-4 font-bold">إعدادات المطعم والتوصيل</h2>
        <form onSubmit={saveSettings} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div><Label htmlFor="restaurant-name">اسم المطعم</Label><Input id="restaurant-name" value={settings.restaurant_name} onChange={(event) => setSettings({ ...settings, restaurant_name: event.target.value })} required /></div>
          <div><Label htmlFor="support-phone">رقم الدعم</Label><Input id="support-phone" dir="ltr" value={settings.support_phone} onChange={(event) => setSettings({ ...settings, support_phone: event.target.value })} /></div>
          <div><Label htmlFor="restaurant-address">عنوان المطعم</Label><Input id="restaurant-address" value={settings.address} onChange={(event) => setSettings({ ...settings, address: event.target.value })} /></div>
          <div><Label htmlFor="opening-hours">ساعات العمل</Label><Input id="opening-hours" value={settings.opening_hours} onChange={(event) => setSettings({ ...settings, opening_hours: event.target.value })} placeholder="مثلاً: 12 ظهراً – 1 بعد منتصف الليل" /></div>
          <div><Label htmlFor="restaurant-logo">رابط الشعار (اختياري)</Label><Input id="restaurant-logo" dir="ltr" value={settings.logo_url} onChange={(event) => setSettings({ ...settings, logo_url: event.target.value })} placeholder="https://…" /></div>
          <div><Label htmlFor="delivery-fee">رسوم التوصيل (د.ع)</Label><Input id="delivery-fee" type="number" min="0" value={settings.delivery_fee_iqd} onChange={(event) => setSettings({ ...settings, delivery_fee_iqd: Number(event.target.value) })} /></div>
          <div><Label htmlFor="free-threshold">حد التوصيل المجاني (د.ع)</Label><Input id="free-threshold" type="number" min="0" value={settings.free_delivery_threshold_iqd} onChange={(event) => setSettings({ ...settings, free_delivery_threshold_iqd: Number(event.target.value) })} /></div>
          <div><Label htmlFor="minimum-order">الحد الأدنى للطلب (د.ع)</Label><Input id="minimum-order" type="number" min="0" value={settings.minimum_order_iqd} onChange={(event) => setSettings({ ...settings, minimum_order_iqd: Number(event.target.value) })} /></div>
          <div className="flex items-end"><Button type="submit" disabled={settingsSaving}>{settingsSaving ? "جارٍ الحفظ…" : "حفظ الإعدادات"}</Button></div>
        </form>
        <p className="mt-3 text-xs text-primary">وضع التجربة مفعل من إعدادات الخادم؛ لم يتم تحويل النظام إلى استقبال إنتاجي.</p>
      </section>


      <section id="delivery-areas" className="mb-8 scroll-mt-24 rounded-xl border bg-card/60 p-5">
        <div className="mb-4"><h2 className="text-lg font-bold">مناطق التوصيل</h2><p className="text-xs text-muted-foreground">إدارة مجمعات بسماية ورسوم التوصيل والحد الأدنى والوقت التقديري.</p></div>
        <form onSubmit={saveArea} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div><Label htmlFor="area-name">اسم المنطقة / المجمع</Label><Input id="area-name" required value={areaDraft.name_ar} onChange={(event) => setAreaDraft({ ...areaDraft, name_ar: event.target.value })} placeholder="المجمع A" /></div>
          <div><Label htmlFor="area-section">المدينة / القطاع</Label><Input id="area-section" value={areaDraft.city_section} onChange={(event) => setAreaDraft({ ...areaDraft, city_section: event.target.value })} /></div>
          <div><Label htmlFor="area-fee">رسوم التوصيل</Label><Input id="area-fee" type="number" min="0" value={areaDraft.delivery_fee} onChange={(event) => setAreaDraft({ ...areaDraft, delivery_fee: Number(event.target.value) })} /></div>
          <div><Label htmlFor="area-minimum">الحد الأدنى</Label><Input id="area-minimum" type="number" min="0" value={areaDraft.minimum_order} onChange={(event) => setAreaDraft({ ...areaDraft, minimum_order: Number(event.target.value) })} /></div>
          <div><Label htmlFor="area-time">الوقت التقديري بالدقائق</Label><Input id="area-time" type="number" min="1" max="240" value={areaDraft.estimated_minutes} onChange={(event) => setAreaDraft({ ...areaDraft, estimated_minutes: Number(event.target.value) })} /></div>
          <div><Label htmlFor="area-order">ترتيب العرض</Label><Input id="area-order" type="number" min="0" value={areaDraft.sort_order} onChange={(event) => setAreaDraft({ ...areaDraft, sort_order: Number(event.target.value) })} /></div>
          <div className="flex items-end gap-2"><Button type="submit" disabled={areaSaving}>{areaSaving ? "جارٍ الحفظ…" : areaDraft.id ? "حفظ المنطقة" : "إضافة المنطقة"}</Button>{areaDraft.id && <Button type="button" variant="outline" onClick={() => setAreaDraft({ id: "", name_ar: "", city_section: "مدينة بسماية", delivery_fee: 1000, minimum_order: 0, estimated_minutes: 30, is_active: true, sort_order: areas.length + 1 })}>إلغاء</Button>}</div>
        </form>
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{areas.map((area) => <div key={area.id} className="flex items-center justify-between gap-3 rounded-lg border bg-background p-3">
          <div><div className="font-semibold">{area.name_ar}</div><div className="text-xs text-muted-foreground">{formatIQD(Number(area.delivery_fee))} · {area.estimated_minutes} دقيقة · {area.is_active ? "مفعّلة" : "متوقفة"}</div></div>
          <div className="flex gap-1"><Button type="button" size="sm" variant="outline" onClick={() => editArea(area)}>تعديل</Button><Button type="button" size="icon" variant="ghost" aria-label="حذف المنطقة" onClick={() => void deleteArea(area)}><Trash2 /></Button></div>
        </div>)}</div>
      </section>
      <section id="categories" className="mb-8 scroll-mt-24 rounded-xl border bg-card/60 p-5">
        <div className="mb-4 flex items-center justify-between gap-3"><div><h2 className="text-lg font-bold">الأقسام والتصنيفات</h2><p className="text-xs text-muted-foreground">أدر أسماء الأقسام ورموزها التعبيرية وترتيب ظهورها في المتجر.</p></div><span className="text-2xl">🗂️</span></div>
        <form onSubmit={saveCategory} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div><Label htmlFor="category-name">اسم القسم</Label><Input id="category-name" required value={categoryDraft.name_ar} onChange={(event) => setCategoryDraft({ ...categoryDraft, name_ar: event.target.value })} placeholder="مثلاً: المشويات" /></div>
          <div><Label htmlFor="category-slug">المعرّف (اختياري)</Label><Input id="category-slug" value={categoryDraft.slug} onChange={(event) => setCategoryDraft({ ...categoryDraft, slug: event.target.value })} placeholder="grills" /></div>
          <div><Label htmlFor="category-emoji">رمز القسم Emoji</Label><Input id="category-emoji" value={categoryDraft.icon_emoji} onChange={(event) => setCategoryDraft({ ...categoryDraft, icon_emoji: event.target.value })} maxLength={16} /></div>
          <div><Label htmlFor="category-order">ترتيب العرض</Label><Input id="category-order" type="number" min="0" value={categoryDraft.sort_order} onChange={(event) => setCategoryDraft({ ...categoryDraft, sort_order: Number(event.target.value) })} /></div>
          <div className="flex items-end gap-2"><Button type="submit" disabled={categorySaving}>{categorySaving ? "جارٍ الحفظ…" : categoryDraft.id ? "حفظ التعديل" : "إضافة القسم"}</Button>{categoryDraft.id && <Button type="button" variant="outline" onClick={() => setCategoryDraft({ id: "", name_ar: "", slug: "", icon_emoji: "🍽️", sort_order: categories.length + 1, is_active: true })}>إلغاء</Button>}</div>
        </form>
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((category) => <div key={category.id} className="flex items-center justify-between gap-3 rounded-lg border bg-background p-3">
            <div className="flex min-w-0 items-center gap-3"><span className="text-2xl">{category.icon_emoji || "🍽️"}</span><div className="min-w-0"><div className="truncate font-semibold">{category.name_ar}</div><div className="text-xs text-muted-foreground">{category.slug} · ترتيب {category.sort_order ?? 0}</div></div></div>
            <div className="flex shrink-0 items-center gap-1"><Switch checked={category.is_active !== false} onCheckedChange={(value) => void toggleCategory(category, value)} aria-label={`تفعيل ${category.name_ar}`} /><Button type="button" size="icon" variant="ghost" aria-label="تعديل القسم" onClick={() => editCategory(category)}><Pencil /></Button><Button type="button" size="icon" variant="ghost" aria-label="حذف القسم" onClick={() => void deleteCategory(category)}><Trash2 /></Button></div>
          </div>)}
        </div>
      </section>

      <section id="notifications" className="mb-8 scroll-mt-24 rounded-xl border bg-card/60 p-5">
        <div className="mb-4 flex items-center justify-between gap-3"><div><h2 className="text-lg font-bold">مركز الإشعارات</h2><p className="text-xs text-muted-foreground">إشعارات الطلبات وتحديثاتها داخل النظام.</p></div><span className="text-2xl">🔔</span></div>
        <PushNotificationSettings />
        <div className="mt-4 space-y-2">
          {notifications.slice(0, 20).map((notification) => <div key={notification.id} className={`flex items-start justify-between gap-3 rounded-lg border p-3 ${notification.is_read ? "bg-background" : "border-primary/40 bg-primary/5"}`}>
            <div className="min-w-0"><div className="font-semibold">{notification.title_ar}</div><p className="mt-1 text-sm text-muted-foreground">{notification.body_ar}</p><time className="mt-1 block text-xs text-muted-foreground">{new Date(notification.created_at).toLocaleString("ar-IQ")}</time></div>
            {!notification.is_read && <Button type="button" size="sm" variant="outline" onClick={() => void markNotificationRead(notification)}>تمت القراءة</Button>}
          </div>)}
          {notifications.length === 0 && <p className="rounded-lg border p-6 text-center text-sm text-muted-foreground">لا توجد إشعارات حالياً.</p>}
        </div>
      </section>
      <section id="finance" className="mb-8 scroll-mt-24 rounded-xl border bg-card/60 p-5">
        <div className="mb-4 flex items-center justify-between gap-3"><div><h2 className="text-lg font-bold">المالية والتشغيل</h2><p className="text-xs text-muted-foreground">إيرادات الطلبات المسلّمة مقابل المصروفات المسجلة للفترة المحددة.</p></div><span className="text-2xl">📊</span></div>
        <div className="mb-4 flex flex-wrap items-end gap-3">
          <div><Label htmlFor="finance-from">من</Label><Input id="finance-from" type="date" value={financeFrom} onChange={(event) => setFinanceFrom(event.target.value)} /></div>
          <div><Label htmlFor="finance-to">إلى</Label><Input id="finance-to" type="date" value={financeTo} onChange={(event) => setFinanceTo(event.target.value)} /></div>
          <Button type="button" variant="outline" onClick={() => void load()} disabled={loading}>تحديث التقرير</Button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Stat label="إيراد الطلبات المسلّمة" value={formatIQD(finance.deliveredRevenue)} />
          <Stat label="المبالغ المسجلة كمقبوضة" value={formatIQD(finance.paidRevenue)} />
          <Stat label="المبالغ المستردة" value={formatIQD(finance.refundedRevenue)} />
          <Stat label="مبالغ مسلّمة غير مقفلة مالياً" value={formatIQD(finance.outstandingRevenue)} />
          <Stat label="المصروفات المسجلة" value={formatIQD(finance.expenseTotal)} />
          <Stat label="الرصيد التشغيلي التقديري" value={formatIQD(finance.operatingBalance)} />
          <Stat label="عدد الطلبات المسلّمة" value={String(finance.deliveredOrders)} />
        </div>
        <p className="my-3 text-xs text-muted-foreground">الرصيد التشغيلي التقديري = المقبوضات المسجلة ناقص المستردات والمصروفات المدخلة. لا يمثل صافي الربح المحاسبي؛ تكلفة المواد والرواتب والعمولات غير محتسبة ما لم تُسجّل كمصروفات.</p>
        <form onSubmit={saveExpense} className="mt-5 grid gap-3 rounded-lg border p-4 sm:grid-cols-2 lg:grid-cols-5">
          <div><Label htmlFor="expense-amount">قيمة المصروف (د.ع)</Label><Input id="expense-amount" type="number" min="1" required value={expenseDraft.amount_iqd || ""} onChange={(event) => setExpenseDraft({ ...expenseDraft, amount_iqd: Number(event.target.value) })} /></div>
          <div><Label htmlFor="expense-category">التصنيف</Label><select id="expense-category" value={expenseDraft.category} onChange={(event) => setExpenseDraft({ ...expenseDraft, category: event.target.value })} className="h-10 w-full rounded-md border border-input bg-background px-3"><option value="تشغيل">تشغيل</option><option value="مواد غذائية">مواد غذائية</option><option value="تغليف">تغليف</option><option value="توصيل">توصيل</option><option value="رواتب">رواتب</option><option value="صيانة">صيانة</option><option value="تسويق">تسويق</option><option value="أخرى">أخرى</option></select></div>
          <div><Label htmlFor="expense-date">التاريخ</Label><Input id="expense-date" type="date" required value={expenseDraft.expense_date} onChange={(event) => setExpenseDraft({ ...expenseDraft, expense_date: event.target.value })} /></div>
          <div><Label htmlFor="expense-description">البيان</Label><Input id="expense-description" value={expenseDraft.description} onChange={(event) => setExpenseDraft({ ...expenseDraft, description: event.target.value })} placeholder="تفاصيل المصروف" /></div>
          <div><Label htmlFor="expense-method">طريقة الدفع</Label><select id="expense-method" value={expenseDraft.payment_method} onChange={(event) => setExpenseDraft({ ...expenseDraft, payment_method: event.target.value })} className="h-10 w-full rounded-md border border-input bg-background px-3"><option value="cash">نقداً</option><option value="transfer">تحويل</option><option value="card">بطاقة</option></select></div>
          <div className="flex items-end"><Button type="submit" className="w-full" disabled={expenseSaving}>{expenseSaving ? "جارٍ التسجيل…" : "تسجيل المصروف"}</Button></div>
        </form>
        <div className="mt-4 overflow-x-auto rounded-lg border">
          <table className="w-full text-sm"><thead className="bg-muted text-right"><tr><th className="p-3">التاريخ</th><th className="p-3">التصنيف</th><th className="p-3">البيان</th><th className="p-3">المبلغ</th><th className="p-3">إجراء</th></tr></thead>
            <tbody>{finance.expenses.map((expense) => <tr key={expense.id} className="border-t"><td className="p-3" dir="ltr">{expense.expense_date}</td><td className="p-3">{expense.category}</td><td className="p-3">{expense.description || "—"}</td><td className="p-3 font-semibold">{formatIQD(Number(expense.amount_iqd))}</td><td className="p-3"><Button type="button" size="icon" variant="ghost" aria-label="حذف المصروف" onClick={() => void deleteExpense(expense)}><Trash2 /></Button></td></tr>)}</tbody>
          </table>
          {finance.expenses.length === 0 && <p className="p-5 text-center text-sm text-muted-foreground">لا توجد مصروفات مسجلة لهذه الفترة.</p>}
        </div>
      </section>

      <section id="categories" className="mb-8 scroll-mt-24 rounded-xl border bg-card/60 p-5">
        <div className="mb-4 flex items-center justify-between gap-3"><div><h2 className="text-lg font-bold">الأقسام والتصنيفات</h2><p className="text-xs text-muted-foreground">أدر أسماء الأقسام ورموزها التعبيرية وترتيب ظهورها في المتجر.</p></div><span className="text-2xl">🗂️</span></div>
        <form onSubmit={saveCategory} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div><Label htmlFor="category-name">اسم القسم</Label><Input id="category-name" required value={categoryDraft.name_ar} onChange={(event) => setCategoryDraft({ ...categoryDraft, name_ar: event.target.value })} placeholder="مثلاً: المشويات" /></div>
          <div><Label htmlFor="category-slug">المعرّف (اختياري)</Label><Input id="category-slug" value={categoryDraft.slug} onChange={(event) => setCategoryDraft({ ...categoryDraft, slug: event.target.value })} placeholder="grills" /></div>
          <div><Label htmlFor="category-emoji">رمز القسم Emoji</Label><Input id="category-emoji" value={categoryDraft.icon_emoji} onChange={(event) => setCategoryDraft({ ...categoryDraft, icon_emoji: event.target.value })} maxLength={16} /></div>
          <div><Label htmlFor="category-order">ترتيب العرض</Label><Input id="category-order" type="number" min="0" value={categoryDraft.sort_order} onChange={(event) => setCategoryDraft({ ...categoryDraft, sort_order: Number(event.target.value) })} /></div>
          <div className="flex items-end gap-2"><Button type="submit" disabled={categorySaving}>{categorySaving ? "جارٍ الحفظ…" : categoryDraft.id ? "حفظ التعديل" : "إضافة القسم"}</Button>{categoryDraft.id && <Button type="button" variant="outline" onClick={() => setCategoryDraft({ id: "", name_ar: "", slug: "", icon_emoji: "🍽️", sort_order: categories.length + 1, is_active: true })}>إلغاء</Button>}</div>
        </form>
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((category) => <div key={category.id} className="flex items-center justify-between gap-3 rounded-lg border bg-background p-3">
            <div className="flex min-w-0 items-center gap-3"><span className="text-2xl">{category.icon_emoji || "🍽️"}</span><div className="min-w-0"><div className="truncate font-semibold">{category.name_ar}</div><div className="text-xs text-muted-foreground">{category.slug} · ترتيب {category.sort_order ?? 0}</div></div></div>
            <div className="flex shrink-0 gap-1"><Button type="button" size="icon" variant="ghost" aria-label="تعديل القسم" onClick={() => editCategory(category)}><Pencil /></Button><Button type="button" size="icon" variant="ghost" aria-label="حذف القسم" onClick={() => void deleteCategory(category)}><Trash2 /></Button></div>
          </div>)}
        </div>
      </section>
      <section id="finance" className="mb-8 scroll-mt-24 rounded-xl border bg-card/60 p-5">
        <div className="mb-4 flex items-center justify-between gap-3"><div><h2 className="text-lg font-bold">المالية والتشغيل</h2><p className="text-xs text-muted-foreground">إيرادات الطلبات المسلّمة مقابل المصروفات المسجلة للفترة المحددة.</p></div><span className="text-2xl">📊</span></div>
        <div className="mb-4 flex flex-wrap items-end gap-3">
          <div><Label htmlFor="finance-from">من</Label><Input id="finance-from" type="date" value={financeFrom} onChange={(event) => setFinanceFrom(event.target.value)} /></div>
          <div><Label htmlFor="finance-to">إلى</Label><Input id="finance-to" type="date" value={financeTo} onChange={(event) => setFinanceTo(event.target.value)} /></div>
          <Button type="button" variant="outline" onClick={() => void load()} disabled={loading}>تحديث التقرير</Button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Stat label="إيراد الطلبات المسلّمة" value={formatIQD(finance.deliveredRevenue)} />
          <Stat label="المبالغ المسجلة كمقبوضة" value={formatIQD(finance.paidRevenue)} />
          <Stat label="مبالغ مسلّمة غير مقفلة مالياً" value={formatIQD(finance.outstandingRevenue)} />
          <Stat label="المصروفات المسجلة" value={formatIQD(finance.expenseTotal)} />
          <Stat label="الرصيد التشغيلي التقديري" value={formatIQD(finance.operatingBalance)} />
          <Stat label="عدد الطلبات المسلّمة" value={String(finance.deliveredOrders)} />
        </div>
        <p className="my-3 text-xs text-muted-foreground">الرصيد التشغيلي التقديري = قيمة الطلبات المسلّمة ناقص المصروفات المدخلة. لا يمثل صافي الربح المحاسبي؛ تكلفة المواد والرواتب والعمولات غير محتسبة ما لم تُسجّل كمصروفات.</p>
        <div className="mt-5 overflow-x-auto rounded-lg border">
          <div className="border-b bg-muted/50 p-3 font-semibold">سجل الطلبات ومبالغها للفترة المحددة ({finance.orders.length})</div>
          <table className="w-full text-sm">
            <thead className="bg-muted text-right"><tr><th className="p-3">رقم الطلب</th><th className="p-3">التاريخ</th><th className="p-3">الحالة</th><th className="p-3">طريقة الدفع</th><th className="p-3">المبلغ</th></tr></thead>
            <tbody>{finance.orders.map((order) => <tr key={order.id} className="border-t">
              <td className="p-3 font-semibold">#{order.order_number}{order.source === "public-trial" && <span className="mr-2 rounded bg-amber-500/10 px-2 py-0.5 text-xs text-amber-700">تجريبي</span>}</td>
              <td className="p-3 whitespace-nowrap" dir="ltr">{new Intl.DateTimeFormat("en-GB", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Baghdad" }).format(new Date(order.created_at))}</td>
              <td className="p-3">{({ pending: "بانتظار التأكيد", confirmed: "مؤكد", preparing: "قيد التحضير", out_for_delivery: "خرج للتوصيل", delivered: "مسلّم", rejected: "مرفوض", cancelled: "ملغي", modified: "معدّل" } as Record<string, string>)[order.status] || order.status}</td>
              <td className="p-3">{({ paid: "مدفوع", unpaid: "غير مدفوع", refunded: "مسترجع" } as Record<string, string>)[order.payment_status] || order.payment_status}</td>
              <td className="p-3 font-bold whitespace-nowrap">{formatIQD(Number(order.total))}</td>
            </tr>)}</tbody>
          </table>
          {finance.orders.length === 0 && <p className="p-5 text-center text-sm text-muted-foreground">لا توجد طلبات ضمن الفترة المحددة.</p>}
        </div>
        <form onSubmit={saveExpense} className="mt-5 grid gap-3 rounded-lg border p-4 sm:grid-cols-2 lg:grid-cols-5">
          <div><Label htmlFor="expense-amount">قيمة المصروف (د.ع)</Label><Input id="expense-amount" type="number" min="1" required value={expenseDraft.amount_iqd || ""} onChange={(event) => setExpenseDraft({ ...expenseDraft, amount_iqd: Number(event.target.value) })} /></div>
          <div><Label htmlFor="expense-category">التصنيف</Label><select id="expense-category" value={expenseDraft.category} onChange={(event) => setExpenseDraft({ ...expenseDraft, category: event.target.value })} className="h-10 w-full rounded-md border border-input bg-background px-3"><option value="تشغيل">تشغيل</option><option value="مواد غذائية">مواد غذائية</option><option value="تغليف">تغليف</option><option value="توصيل">توصيل</option><option value="رواتب">رواتب</option><option value="صيانة">صيانة</option><option value="تسويق">تسويق</option><option value="أخرى">أخرى</option></select></div>
          <div><Label htmlFor="expense-date">التاريخ</Label><Input id="expense-date" type="date" required value={expenseDraft.expense_date} onChange={(event) => setExpenseDraft({ ...expenseDraft, expense_date: event.target.value })} /></div>
          <div><Label htmlFor="expense-description">البيان</Label><Input id="expense-description" value={expenseDraft.description} onChange={(event) => setExpenseDraft({ ...expenseDraft, description: event.target.value })} placeholder="تفاصيل المصروف" /></div>
          <div className="flex items-end"><Button type="submit" className="w-full" disabled={expenseSaving}>{expenseSaving ? "جارٍ التسجيل…" : "تسجيل المصروف"}</Button></div>
        </form>
        <div className="mt-4 overflow-x-auto rounded-lg border">
          <table className="w-full text-sm"><thead className="bg-muted text-right"><tr><th className="p-3">التاريخ</th><th className="p-3">التصنيف</th><th className="p-3">البيان</th><th className="p-3">المبلغ</th><th className="p-3">إجراء</th></tr></thead>
            <tbody>{finance.expenses.map((expense) => <tr key={expense.id} className="border-t"><td className="p-3" dir="ltr">{expense.expense_date}</td><td className="p-3">{expense.category}</td><td className="p-3">{expense.description || "—"}</td><td className="p-3 font-semibold">{formatIQD(Number(expense.amount_iqd))}</td><td className="p-3"><Button type="button" size="icon" variant="ghost" aria-label="حذف المصروف" onClick={() => void deleteExpense(expense)}><Trash2 /></Button></td></tr>)}</tbody>
          </table>
          {finance.expenses.length === 0 && <p className="p-5 text-center text-sm text-muted-foreground">لا توجد مصروفات مسجلة لهذه الفترة.</p>}
        </div>
      </section>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="font-bold">قائمة المنتجات ({products.length})</h2>
        <Button size="sm" onClick={openNew}><Plus /> منتج جديد</Button>
      </div>
      {error && <p role="alert" className="mb-4 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
      {loading ? <p className="py-10 text-center text-muted-foreground">جارٍ تحميل بيانات المطعم…</p> : (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted text-right"><tr><th className="p-3">المنتج</th><th className="p-3">التصنيف</th><th className="p-3">السعر</th><th className="p-3">متوفر</th><th className="p-3">إجراءات</th></tr></thead>
            <tbody>{products.map((product) => (
              <tr key={product.id} className="border-t">
                <td className="p-3"><div className="flex items-center gap-3">{product.image_path && <img src={product.image_path} alt="" className="size-12 rounded-lg object-cover" />}<span className="font-semibold">{product.name_ar}</span></div></td>
                <td className="p-3">{categories.find((category) => category.id === product.category_id)?.name_ar || product.category_slug || "—"}</td>
                <td className="p-3">{formatIQD(Number(product.price_iqd))}</td>
                <td className="p-3"><Switch checked={product.is_available} onCheckedChange={(value) => void toggle(product, value)} aria-label={`توفر ${product.name_ar}`} /></td>
                <td className="p-3"><div className="flex gap-1"><Button size="icon" variant="ghost" aria-label="تعديل" onClick={() => openEdit(product)}><Pencil /></Button><Button size="icon" variant="ghost" aria-label="حذف" onClick={() => void remove(product)}><Trash2 /></Button></div></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      <Dialog open={!!editing || form.category_id !== ""} onOpenChange={(open) => { if (!open) { setEditing(null); setForm(blank); } }}>
        <DialogContent dir="rtl">
          <DialogHeader><DialogTitle>{editing ? "تعديل المنتج" : "إضافة منتج"}</DialogTitle></DialogHeader>
          <form className="space-y-3" onSubmit={save}>
            <div><Label htmlFor="product-name">اسم المنتج</Label><Input id="product-name" required value={form.name_ar} onChange={(event) => setForm({ ...form, name_ar: event.target.value })} /></div>
            <div><Label htmlFor="product-description">الوصف</Label><Input id="product-description" value={form.description_ar || ""} onChange={(event) => setForm({ ...form, description_ar: event.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label htmlFor="product-price">السعر (د.ع)</Label><Input id="product-price" type="number" min="0" required value={form.price_iqd} onChange={(event) => setForm({ ...form, price_iqd: Number(event.target.value) })} /></div>
              <div><Label htmlFor="product-large">سعر الحجم الكبير</Label><Input id="product-large" type="number" min="0" value={form.large_price_iqd ?? ""} onChange={(event) => setForm({ ...form, large_price_iqd: event.target.value ? Number(event.target.value) : null })} /></div>
            </div>
            <div><Label htmlFor="product-category">التصنيف</Label><select id="product-category" required value={form.category_id} onChange={(event) => setForm({ ...form, category_id: event.target.value })} className="h-10 w-full rounded-md border border-input bg-background px-3">{categories.map((category) => <option key={category.id} value={category.id}>{category.name_ar}</option>)}</select></div>
            <div><Label htmlFor="product-image">رابط الصورة</Label><Input id="product-image" value={form.image_path || ""} onChange={(event) => setForm({ ...form, image_path: event.target.value })} placeholder="https://…" /></div>
            <Button type="submit" className="w-full" disabled={saving}>{saving ? "جارٍ الحفظ…" : "حفظ المنتج"}</Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
function Stat({ label, value }: { label: string; value: string }) {
  return <div className="admin-metric-card rounded-lg border bg-card p-4"><div className="text-sm text-muted-foreground">{label}</div><div className="mt-1 text-xl font-extrabold">{value}</div></div>;
}
