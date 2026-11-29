import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { MenuItem } from "@/lib/menu-data";
import { formatIQD, unitPrice } from "@/lib/pricing";
import { actions } from "@/lib/store";

export function ItemDialog({ item, onClose }: { item: MenuItem | null; onClose: () => void }) {
  return (
    <Dialog open={!!item} onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="rtl" className="max-w-md">
        {item && <ItemForm key={item.id} item={item} onDone={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function ItemForm({ item, onDone }: { item: MenuItem; onDone: () => void }) {
  const [sizeId, setSizeId] = useState(item.sizes[0]?.id);
  const [addons, setAddons] = useState<string[]>([]);
  const [qty, setQty] = useState(1);
  const unit = unitPrice(item, sizeId, addons);
  const size = item.sizes.find((s) => s.id === sizeId);

  return (
    <>
      <DialogHeader className="text-right">
        <div className="mb-2 h-40 overflow-hidden rounded-xl bg-secondary">{item.imageUrl ? <img src={item.imageUrl} alt={item.name} className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-sm text-muted-foreground">لا توجد صورة متاحة</div>}</div>
        <DialogTitle className="text-xl">{item.name}</DialogTitle>
        <DialogDescription>{item.description}</DialogDescription>
      </DialogHeader>
      {item.sizes.length > 0 && (
        <fieldset>
          <legend className="mb-2 font-bold">الحجم</legend>
          <div className="flex flex-wrap gap-2">
            {item.sizes.map((s) => (
              <button key={s.id} type="button" onClick={() => setSizeId(s.id)}
                className={`rounded-full border px-4 py-1.5 text-sm ${sizeId === s.id ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"}`}>
                {s.label}{s.priceDelta > 0 && ` +${formatIQD(s.priceDelta)}`}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      {item.addons.length > 0 && (
        <fieldset>
          <legend className="mb-2 font-bold">الإضافات</legend>
          <div className="space-y-2">
            {item.addons.map((a) => (
              <label key={a.id} className="flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2">
                <span className="flex items-center gap-2">
                  <input type="checkbox" className="accent-(--primary) size-4" checked={addons.includes(a.id)}
                    onChange={(e) => setAddons(e.target.checked ? [...addons, a.id] : addons.filter((x) => x !== a.id))} />
                  {a.label}
                </span>
                <span className="text-sm text-muted-foreground">+{formatIQD(a.price)}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <div className="flex items-center justify-between gap-3 pt-2">
        <div className="flex items-center gap-2">
          <Button size="icon" variant="outline" aria-label="زيادة" onClick={() => setQty(qty + 1)}><Plus /></Button>
          <span className="w-6 text-center font-bold">{qty}</span>
          <Button size="icon" variant="outline" aria-label="إنقاص" onClick={() => setQty(Math.max(1, qty - 1))}><Minus /></Button>
        </div>
        <Button className="flex-1" onClick={() => {
          actions.addToCart({
            itemId: item.id, name: item.name, emoji: item.emoji, unitPrice: unit, quantity: qty,
            addonLabels: item.addons.filter((a) => addons.includes(a.id)).map((a) => a.label),
            ...(size ? { sizeLabel: size.label } : {}),
          });
          toast.success(`أُضيف ${item.name} إلى السلة`);
          onDone();
        }}>
          أضف للسلة · {formatIQD(unit * qty)}
        </Button>
      </div>
    </>
  );
}
