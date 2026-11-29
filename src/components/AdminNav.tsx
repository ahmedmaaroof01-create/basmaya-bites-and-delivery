import { Link } from "@tanstack/react-router";

export function AdminNav() {
  const cls = "rounded-lg px-4 py-2 text-sm font-semibold hover:bg-muted";
  return (
    <div className="mb-6 flex gap-2 border-b pb-3">
      <Link to="/admin" activeOptions={{ exact: true }} className={cls} activeProps={{ className: "bg-primary text-primary-foreground hover:bg-primary" }}>القائمة</Link>
      <Link to="/admin/orders" className={cls} activeProps={{ className: "bg-primary text-primary-foreground hover:bg-primary" }}>الطلبات</Link>
    </div>
  );
}
