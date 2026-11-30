import { Link } from "@tanstack/react-router";
import { ShoppingBag, ClipboardList, LayoutDashboard, CalendarDays } from "lucide-react";
import { useStore } from "@/lib/store";

export function SiteHeader() {
  const count = useStore((s) => s.cart.reduce((n, l) => n + l.quantity, 0));
  const logoUrl = useStore((s) => s.logoUrl);
  const address = useStore((s) => s.restaurantAddress);
  const openingHours = useStore((s) => s.openingHours);
  return (
    <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
        <Link to="/" className="flex min-w-0 items-center gap-2">
          <img src={logoUrl || "/icon-192.png"} alt="شعار مطعمكم" width={36} height={36} className="size-9 shrink-0 rounded-lg object-contain" onError={(event) => { event.currentTarget.src = "/icon-192.png"; }} />
          <div className="min-w-0 leading-tight">
            <div className="truncate text-lg font-extrabold text-primary">مطعمكم</div>
            <div className="truncate text-xs text-muted-foreground">{address}{openingHours ? ` · ${openingHours}` : ""}</div>
          </div>
        </Link>
        <nav className="flex items-center gap-1 text-sm font-semibold">
          <Link to="/reservations" aria-label="الحجوزات" title="الحجوزات" className="flex items-center gap-1 rounded-lg px-3 py-2 transition-colors hover:bg-muted" activeProps={{ className: "text-primary" }}>\n            <CalendarDays className="size-4" /> <span className="hidden sm:inline">الحجوزات</span>\n          </Link>\n          <Link to="/track" aria-label="تتبع الطلب" title="تتبع الطلب" className="flex items-center gap-1 rounded-lg px-3 py-2 transition-colors hover:bg-muted" activeProps={{ className: "text-primary" }}>
            <ClipboardList className="size-4" /> <span className="hidden sm:inline">طلباتي</span>
          </Link>
          <Link to="/admin" aria-label="الإدارة" title="الإدارة" className="flex items-center gap-1 rounded-lg px-3 py-2 transition-colors hover:bg-muted" activeProps={{ className: "text-primary" }}>
            <LayoutDashboard className="size-4" /> <span className="hidden sm:inline">الإدارة</span>
          </Link>
          <Link to="/cart" className="relative flex items-center gap-1 rounded-lg bg-primary px-3 py-2 text-primary-foreground">
            <ShoppingBag className="size-4" /> <span>السلة</span>
            {count > 0 && (
              <span className="absolute -top-2 -left-2 grid size-5 place-items-center rounded-full bg-accent text-xs text-accent-foreground">{count}</span>
            )}
          </Link>
        </nav>
      </div>
    </header>
  );
}
