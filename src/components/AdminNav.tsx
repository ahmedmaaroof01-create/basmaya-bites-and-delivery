import { Link } from "@tanstack/react-router";

export function AdminNav() {
  const cls = "rounded-lg px-4 py-2 text-sm font-semibold hover:bg-muted";
  return (
    <nav aria-label="أقسام الإدارة" className="admin-section-nav mb-6 flex flex-wrap gap-2 border-b pb-3">
      <a href="/admin#products" className={cls}>المنتجات</a>
      <a href="/admin#restaurant-settings" className={cls}>إعدادات المطعم</a>
      <Link to="/admin/reservations" className={cls} activeProps={{ className: "bg-primary text-primary-foreground hover:bg-primary" }}>الحجوزات</Link>
      <Link to="/admin/orders" className={cls} activeProps={{ className: "bg-primary text-primary-foreground hover:bg-primary" }}>الطلبات</Link>
      <a href="/admin#categories" className={cls}>الأقسام</a>
      <a href="/admin#delivery-areas" className={cls}>التوصيل</a>
      <Link to="/admin/finance" className={cls} activeProps={{ className: "bg-primary text-primary-foreground hover:bg-primary" }}>المالية</Link>
      <a href="/admin#notifications" className={cls}>الإشعارات</a>
    </nav>
  );
}
