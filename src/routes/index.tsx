import { BlurText } from "@/components/BlurText";
import { Button } from "@/components/ui/button";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Clock, MapPin, Truck } from "lucide-react";
import heroImg from "@/assets/hero-food.jpg";
import type { MenuItem } from "@/lib/menu-data";
import { formatIQD } from "@/lib/pricing";
import { useStore } from "@/lib/store";
import { ItemDialog } from "@/components/ItemDialog";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "مطعمكم بسماية | قائمة الطعام" },
      { name: "description", content: "شاورما، مشويات، برغر وبيتزا مع توصيل لجميع مجمعات مدينة بسماية." },
      { property: "og:title", content: "مطعمكم بسماية | قائمة الطعام" },
      { property: "og:description", content: "شاورما، مشويات، برغر وبيتزا مع توصيل لجميع مجمعات مدينة بسماية." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const menu = useStore((s) => s.menu);
  const categories = useStore((s) => s.categories);
  const catalogStatus = useStore((s) => s.catalogStatus);
  const catalogError = useStore((s) => s.catalogError);
  const trialMode = useStore((s) => s.trialMode);
  const freeDeliveryThreshold = useStore((s) => s.freeDeliveryThreshold);
  const estimatedDeliveryMinutes = useStore((s) => s.estimatedDeliveryMinutes);
  const [cat, setCat] = useState<string>("all");
  const [selected, setSelected] = useState<MenuItem | null>(null);
  const shown = menu.filter((m) => cat === "all" || m.categoryId === cat);

  return (
    <div>
      {trialMode && <div role="status" className="border-b border-primary/20 bg-primary/5 px-4 py-2 text-center text-xs font-semibold text-primary">وضع تجريبي: الطلبات الحالية للاختبار وليست استقبالاً تشغيلياً نهائياً.</div>}
      <section className="storefront-hero relative isolate overflow-hidden">
        <img src={heroImg} alt="أطباق مطعمكم" width={1600} height={912} fetchPriority="high" className="absolute inset-0 -z-10 h-full w-full object-cover" />
        <div className="absolute inset-0 -z-10" style={{ background: "var(--gradient-hero)" }} />
        <div className="storefront-hero__content mx-auto max-w-6xl px-4 pb-10 pt-24 text-foreground sm:pt-36">
          <h1 className="storefront-title font-extrabold"><BlurText text="مطعمكم بسماية" /></h1>
          <p className="mt-3 max-w-lg text-lg opacity-90">وجبتك المفضلة، لباب بيتك في بسماية.</p>
          <div className="mt-6 flex flex-wrap gap-3 text-sm">
            {estimatedDeliveryMinutes > 0 && <span className="flex items-center gap-1 rounded-full bg-background/15 px-3 py-1.5 backdrop-blur"><Clock className="size-4" /> نحو {estimatedDeliveryMinutes} دقيقة</span>}
            <span className="flex items-center gap-1 rounded-full bg-background/15 px-3 py-1.5 backdrop-blur"><MapPin className="size-4" /> التوصيل داخل مدينة بسماية</span>
            {freeDeliveryThreshold > 0 && <span className="flex items-center gap-1 rounded-md bg-primary/10 px-3 py-1.5 text-primary"><Truck className="size-4" /> توصيل مجاني من {formatIQD(freeDeliveryThreshold)}</span>}
          </div>
        </div>
      </section>

      <div className="sticky top-16 z-30 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-4 py-3">
          {[{ id: "all", name: "الكل", emoji: "⭐" }, ...categories].map((c) => (
            <Button variant="outline" key={c.id} onClick={() => setCat(c.id)}
              className={`shrink-0 rounded-md border px-4 py-2 text-sm font-semibold ${cat === c.id ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted"}`}>
              {c.emoji} {c.name}
            </Button>
          ))}
        </div>
      </div>

      {catalogStatus === "loading" && <p className="mx-auto max-w-6xl px-4 py-10 text-center text-muted-foreground">جارٍ تحميل قائمة مطعمكم…</p>}
      {catalogStatus === "error" && <p role="alert" className="mx-auto max-w-6xl px-4 py-10 text-center text-destructive">{catalogError}</p>}
      {catalogStatus === "ready" && shown.length === 0 && <p className="py-12 text-center text-muted-foreground">لا توجد وجبات متاحة حالياً.</p>}
      <section className="mx-auto grid max-w-6xl gap-4 px-4 py-8 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((item) => (
          <Button variant="outline" key={item.id} disabled={!item.available} onClick={() => setSelected(item)}
            className="storefront-product rb-card group h-auto whitespace-normal flex items-stretch gap-4 rounded-lg border bg-card p-4 text-right transition disabled:opacity-50">
            <div className="size-24 shrink-0 overflow-hidden rounded-md bg-secondary transition group-hover:scale-[1.02]">{item.imageUrl ? <img src={item.imageUrl} alt={item.name} loading="lazy" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-xs text-muted-foreground">لا توجد صورة</div>}</div>
            <div className="flex min-w-0 flex-1 flex-col">
              <div className="flex items-center gap-2">
                <h3 className="truncate font-bold">{item.name}</h3>
                {item.popular && <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-xs text-accent-foreground">الأكثر طلباً</span>}
              </div>
              <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{item.description}</p>
              <div className="mt-auto flex items-center justify-between pt-2">
                <span className="font-extrabold text-primary">{formatIQD(item.price)}</span>
                <span className="text-sm font-semibold">{item.available ? "+ أضف" : "غير متوفر"}</span>
              </div>
            </div>
          </Button>
        ))}
      </section>
      <ItemDialog item={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
