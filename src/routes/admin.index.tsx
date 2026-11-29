import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { AdminNav } from "@/components/AdminNav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { categories, type MenuItem } from "@/lib/menu-data";
import { formatIQD } from "@/lib/pricing";
import { actions, useStore } from "@/lib/store";

export const Route = createFileRoute("/admin/")({
  head: () => ({
    meta: [
      { title: "إدارة القائمة | ستي فود" },
      { name: "description", content: "لوحة إدارة قائمة طعام ستي فود." },
      { property: "og:title", content: "إدارة القائمة | ستي فود" },
      { property: "og:description", content: "لوحة إدارة قائمة طعام ستي فود." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminMenu,
});

function AdminMenu() {
  const menu = useStore((s) => s.menu);
  const orders = useStore((s) => s.orders);
  const [editing, setEditing] = useState<MenuItem | null>(null);
  const active = orders.filter((o) => o.status !== "delivered" && o.status !== "cancelled").length;
  const revenue = orders.filter((o) => o.status === "delivered").reduce((s, o) => s + o.total, 0);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="mb-4 text-2xl font-bold">لوحة الإدارة</h1>
      <AdminNav />
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Stat label="إجمالي الطلبات" value={String(orders.length)} />
        <Stat label="طلبات نشطة" value={String(active)} />
        <Stat label="مبيعات مُسلّمة" value={formatIQD(revenue)} />
      </div>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-bold">عناصر القائمة ({menu.length})</h2>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => actions.resetMenu()}>استعادة الأصلية</Button>
          <Button size="sm" onClick={() => setEditing({ id: `item-${Date.now()}`, categoryId: "shawarma", name: "", description: "", price: 0, emoji: "🍽️", available: true, sizes: [], addons: [] })}><Plus /> وجبة جديدة</Button>
        </div>
      </div>
      <div className="overflow-x-auto rounded-2xl border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted text-right"><tr><th className="p-3">الوجبة</th><th className="p-3">التصنيف</th><th className="p-3">السعر</th><th className="p-3">متوفر</th><th className="p-3"></th></tr></thead>
          <tbody>
            {menu.map((m) => (
              <tr key={m.id} className="border-t">
                <td className="p-3 font-semibold">{m.emoji} {m.name}</td>
                <td className="p-3">{categories.find((c) => c.id === m.categoryId)?.name}</td>
                <td className="p-3">{formatIQD(m.price)}</td>
                <td className="p-3"><Switch checked={m.available} onCheckedChange={(v) => actions.saveItem({ ...m, available: v })} aria-label={`توفر ${m.name}`} /></td>
                <td className="p-3">
                  <div className="flex justify-end gap-1">
                    <Button size="icon" variant="ghost" aria-label={`تعديل ${m.name}`} onClick={() => setEditing(m)}><Pencil /></Button>
                    <Button size="icon" variant="ghost" aria-label={`حذف ${m.name}`} onClick={() => confirm(`حذف ${m.name}؟`) && actions.deleteItem(m.id)}><Trash2 /></Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent dir="rtl">
          {editing && <EditForm key={editing.id} item={editing} onDone={() => setEditing(null)} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return <div className="rounded-2xl border bg-card p-4"><div className="text-sm text-muted-foreground">{label}</div><div className="mt-1 text-2xl font-extrabold">{value}</div></div>;
}

function EditForm({ item, onDone }: { item: MenuItem; onDone: () => void }) {
  const [f, setF] = useState(item);
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); actions.saveItem(f); onDone(); }}>
      <DialogHeader><DialogTitle>{item.name ? "تعديل الوجبة" : "وجبة جديدة"}</DialogTitle></DialogHeader>
      <div className="grid grid-cols-[80px_1fr] gap-3">
        <div className="space-y-1.5"><Label htmlFor="emoji">رمز</Label><Input id="emoji" value={f.emoji} onChange={(e) => setF({ ...f, emoji: e.target.value })} /></div>
        <div className="space-y-1.5"><Label htmlFor="iname">الاسم</Label><Input id="iname" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
      </div>
      <div className="space-y-1.5"><Label htmlFor="desc">الوصف</Label><Input id="desc" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5"><Label htmlFor="price">السعر (د.ع)</Label><Input id="price" type="number" min={0} step={250} required value={f.price} onChange={(e) => setF({ ...f, price: Number(e.target.value) })} /></div>
        <div className="space-y-1.5">
          <Label htmlFor="cat">التصنيف</Label>
          <select id="cat" value={f.categoryId} onChange={(e) => setF({ ...f, categoryId: e.target.value })} className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm">
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
      </div>
      <Button type="submit" className="w-full">حفظ</Button>
    </form>
  );
}
