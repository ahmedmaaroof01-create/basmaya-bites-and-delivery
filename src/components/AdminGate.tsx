import { supabase } from "@/integrations/supabase/client";
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  bootstrapAdmin, clearAdminAccessToken, getAdminAccessToken,
  requestAdminCode, saveAdminAccessToken, verifyAdminCode,
} from "@/lib/supabase-api";

const OWNER_EMAIL = "ahmed.maaroof01@gmail.com";


export function AdminGate({ children }: { children: ReactNode }) {
  const [accessToken, setAccessToken] = useState("");
  const [email, setEmail] = useState(OWNER_EMAIL);
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(async ({ data }) => {
      const existing = data.session?.access_token || getAdminAccessToken();
      if (!existing) return;
      try {
        await bootstrapAdmin(existing);
        saveAdminAccessToken(existing);
        if (active) setAccessToken(existing);
      } catch {
        clearAdminAccessToken();
        if (active) setError("انتهت جلسة الإدارة. تحقق من الحساب مجدداً.");
      }
    });
    return () => { active = false; };
  }, []);

  async function sendCode() {
    setBusy(true); setError("");
    try {
      await requestAdminCode(email.trim().toLowerCase());
      setSent(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "تعذر إرسال رمز الدخول");
    } finally { setBusy(false); }
  }

  async function verifyCode(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true); setError("");
    try {
      const session = await verifyAdminCode(email.trim().toLowerCase(), code.trim());
      const { error: sessionError } = await supabase.auth.setSession({ access_token: session.access_token, refresh_token: session.refresh_token });
      if (sessionError) throw sessionError;
      await bootstrapAdmin(session.access_token);
      saveAdminAccessToken(session.access_token);
      setAccessToken(session.access_token);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "تعذر التحقق من الحساب");
    } finally { setBusy(false); }
  }

  if (accessToken) return <>{children}</>;

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <section className="rounded-lg border bg-card p-6">
        <h1 className="text-xl font-bold">دخول إدارة ستي فود</h1>
        <p className="mt-2 text-sm text-muted-foreground">الدخول برمز يُرسل إلى بريد المالك. لا تمنح هذه الخطوة صلاحية الإدارة إلا للبريد الموثق والمصرح به على الخادم.</p>
        <div className="mt-5 space-y-3">
          <div>
            <label htmlFor="admin-email" className="mb-1 block text-sm font-semibold">البريد الإلكتروني</label>
            <Input id="admin-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} disabled={sent} autoComplete="email" />
          </div>
          {!sent ? (
            <Button className="w-full" onClick={() => void sendCode()} disabled={busy || !email.includes("@")}>{busy ? "جارٍ الإرسال…" : "إرسال رمز الدخول"}</Button>
          ) : (
            <form className="space-y-3" onSubmit={verifyCode}>
              <div>
                <label htmlFor="admin-code" className="mb-1 block text-sm font-semibold">رمز البريد</label>
                <Input id="admin-code" dir="ltr" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(event) => setCode(event.target.value)} required />
              </div>
              <Button type="submit" className="w-full" disabled={busy || code.trim().length < 6}>{busy ? "جارٍ التحقق…" : "تأكيد الدخول"}</Button>
              <Button type="button" variant="ghost" className="w-full" onClick={() => { setSent(false); setCode(""); }}>تغيير البريد أو إعادة الإرسال</Button>
            </form>
          )}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </div>
      </section>
    </div>
  );
}
