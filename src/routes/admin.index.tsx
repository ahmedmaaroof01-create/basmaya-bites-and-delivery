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

type Product = {
  id: string; category_id: string; category_slug?: string; name_ar: string;
  description_ar?: string; price_iqd: number; large_price_iqd?: number | null;
  is_available: boolean; image_path?: string | null; sort_order?: number;
};
type Category = { id: string; slug: string; name_ar: string };
type Stats = { totalOrders: number; todayOrders: number; pending: number; todayRevenue: number };
const blank: Omit<Product, "id"> = { category_id: "", name_ar: "", description_ar: "", price_iqd: 0, large_price_iqd: null, is_available: true, image_path: "", sort_order: 0 };

export const Route = createFileRoute("/admin/")({
  head: () => ({ meta: [
    { title: "إدارة القائمة | ستي فود" },
    { property: "og:title", content: "إدارة القائمة | ستي فود بسماية" },
    { property: "og:description", content: "إدارة قائمة ستي فود وإعدادات التوصيل في بسماية." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "description", content: "إدارة قائمة ستي فود وإعدادات التوصيل في بسماية." },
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
  const [settings, setSettings] = useState({ restaurant_name: "ستي فود", support_phone: "", delivery_fee_iqd: 1000, free_delivery_threshold_iqd: 30000, minimum_order_iqd: 0 });
  const [settingsSaving, setSettingsSaving] = useState(false);

  async function load() {
    setLoading(true); setError("");
    try {
      const [p, c, s, config] = await Promise.all([
        adminRequest<{ products: Product[] }>("admin/products", "GET", undefined, token),
        adminRequest<{ categories: Category[] }>("admin/categories", "GET", undefined, token),
        adminRequest<Stats>("admin/stats", "GET", undefined, token),
        adminRequest<{ settings: { key: string; value: unknown }[] }>("admin/settings", "GET", undefined, token),
      ]);
      setProducts(p.products || []);
      setCategories(c.categories || []);
      setStats(s);
      const values = Object.fromEntries((config.settings || []).map((item) => [item.key, item.value]));
      setSettings({
        restaurant_name: String(values["restaurant_name"] || "ستي فود"),
        support_phone: String(values["support_phone"] || ""),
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
        delivery_fee_iqd: Number(settings.delivery_fee_iqd),
        free_delivery_threshold_iqd: Number(settings.free_delivery_threshold_iqd),
        minimum_order_iqd: Number(settings.minimum_order_iqd),
      }, token);
      await actions.loadCatalog();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "تعذر حفظ إعدادات المطعم");
    } finally { setSettingsSaving(false); }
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
      <h1 className="mb-4 text-2xl font-bold">إدارة ستي فود</h1>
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
          <div><Label htmlFor="delivery-fee">رسوم التوصيل (د.ع)</Label><Input id="delivery-fee" type="number" min="0" value={settings.delivery_fee_iqd} onChange={(event) => setSettings({ ...settings, delivery_fee_iqd: Number(event.target.value) })} /></div>
          <div><Label htmlFor="free-threshold">حد التوصيل المجاني (د.ع)</Label><Input id="free-threshold" type="number" min="0" value={settings.free_delivery_threshold_iqd} onChange={(event) => setSettings({ ...settings, free_delivery_threshold_iqd: Number(event.target.value) })} /></div>
          <div><Label htmlFor="minimum-order">الحد الأدنى للطلب (د.ع)</Label><Input id="minimum-order" type="number" min="0" value={settings.minimum_order_iqd} onChange={(event) => setSettings({ ...settings, minimum_order_iqd: Number(event.target.value) })} /></div>
          <div className="flex items-end"><Button type="submit" disabled={settingsSaving}>{settingsSaving ? "جارٍ الحفظ…" : "حفظ الإعدادات"}</Button></div>
        </form>
        <p className="mt-3 text-xs text-primary">وضع التجربة مفعل من إعدادات الخادم؛ لم يتم تحويل النظام إلى استقبال إنتاجي.</p>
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
  return <div className="rounded-lg border bg-card p-4"><div className="text-sm text-muted-foreground">{label}</div><div className="mt-1 text-xl font-extrabold">{value}</div></div>;
}
