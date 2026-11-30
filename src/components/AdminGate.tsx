import type { ReactNode } from "react";

/**
 * Public administration mode.
 * The admin routes are intentionally accessible without an account or OTP.
 */
export function AdminGate({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
