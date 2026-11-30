import { Link } from "@tanstack/react-router";

export function AdminNav() {
  const cls = "rounded-lg px-4 py-2 text-sm font-semibold hover:bg-muted";
  return (
    <nav aria-label="أقسام الإدارة" className="admin-section-nav mb-6 flex flex-wrap gap-2 border-b pb-3">
      <Link to="/admin" activeOptions={{ exact: true }} className={cls} activeProps={{ className: "bg-primary text-primary-foreground hover:bg-primary" }}>المنتجات</Link>
      <a href="/admin#restaurant-settings" className={cls}>إعدادات المطعم</a>
      <Link to="/admin/reservations" className={cls} activeProps={{ className: "bg-primary text-primary-foreground hover:bg-primary" }}>الحجوزات</Link>\n      <Link to="/admin/orders" className={cls} activeProps={{ className: "bg-primary text-primary-foreground hover:bg-primary" }}>الطلبات</Link>
      <a href="/admin#categories" className={cls}>الأقسام</a>
      <a href="/admin#delivery-areas" className={cls}>التوصيل</a>
      <a href="/admin#finance" className={cls}>المالية</a>
      <a href="/admin#notifications" className={cls}>الإشعارات</a>
    </nav>
  );
}
