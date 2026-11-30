import { Check, ChefHat, Bike, PackageCheck, ClipboardCheck } from "lucide-react";
import { STATUS_FLOW, STATUS_LABELS, type OrderStatus } from "@/lib/store";

const icons = { pending: ClipboardCheck, confirmed: ClipboardCheck, preparing: ChefHat, out_for_delivery: Bike, delivered: PackageCheck };
type Order = { status: OrderStatus; history: { status: OrderStatus; at: string }[] };

export function StatusTimeline({ order }: { order: Order }) {
  const current = STATUS_FLOW.indexOf(order.status);
  return (
    <ol className="space-y-0">
      {STATUS_FLOW.map((s, i) => {
        const Icon = icons[s as keyof typeof icons] || ClipboardCheck;
        const done = i <= current;
        const at = order.history.find((h) => h.status === s)?.at;
        return (
          <li key={s} className="relative flex gap-4 pb-8 last:pb-0">
            {i < STATUS_FLOW.length - 1 && <span className={`absolute right-5 top-10 h-[calc(100%-2.5rem)] w-0.5 ${i < current ? "bg-primary" : "bg-border"}`} />}
            <span className={`grid size-10 shrink-0 place-items-center rounded-full ${done ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"} ${i === current && order.status !== "delivered" ? "animate-pulse" : ""}`}>
              {done && i < current ? <Check className="size-5" /> : <Icon className="size-5" />}
            </span>
            <div className="pt-2">
              <div className={`font-bold ${done ? "" : "text-muted-foreground"}`}>{STATUS_LABELS[s]}</div>
              {at && <div className="text-xs text-muted-foreground">{new Date(at).toLocaleTimeString("ar-IQ", { hour: "2-digit", minute: "2-digit" })}</div>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
