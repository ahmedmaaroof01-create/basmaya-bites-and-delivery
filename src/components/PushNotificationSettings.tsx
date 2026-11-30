import { useEffect, useState } from "react";
import { Bell, BellOff, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  disableOrderPushNotifications,
  enableOrderPushNotifications,
  isPushConfigured,
  isPushSupported,
} from "@/lib/push-notifications";

export function PushNotificationSettings() {
  const [supported, setSupported] = useState(false);
  const [configured, setConfigured] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const canPush = isPushSupported();
    setSupported(canPush);
    setConfigured(isPushConfigured());

    if (!canPush) {
      setChecking(false);
      return;
    }

    let active = true;
    void navigator.serviceWorker.ready
      .then((registration) => registration.pushManager.getSubscription())
      .then((subscription) => {
        if (active) setSubscribed(Boolean(subscription));
      })
      .catch(() => {
        if (active) setSubscribed(false);
      })
      .finally(() => {
        if (active) setChecking(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function toggleSubscription() {
    setBusy(true);
    try {
      if (subscribed) {
        await disableOrderPushNotifications();
        setSubscribed(false);
        toast.success("تم إيقاف إشعارات هذا الجهاز");
      } else {
        await enableOrderPushNotifications();
        setSubscribed(true);
        toast.success("تم تسجيل هذا الجهاز للإشعارات");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "تعذر تحديث إعداد الإشعارات");
    } finally {
      setBusy(false);
    }
  }

  const status = !supported
    ? "المتصفح أو وضع التثبيت الحالي لا يدعم إشعارات الويب."
    : subscribed
      ? "هذا الجهاز مسجل لاستلام إشعارات الطلبات. صوت التنبيه يخضع لإعدادات المتصفح ونظام التشغيل."
      : !configured
        ? "خدمة الإشعارات لم تُهيأ بعد؛ يلزم إعداد مفتاح VAPID العام والخادم أولاً."
        : "يمكنك تفعيل إشعارات الطلبات على هذا الجهاز. سيستخدم المتصفح صوت الإشعار الافتراضي للجهاز إذا سمحت إعداداته بذلك.";

  return (
    <section className="rounded-xl border bg-background p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="flex items-center gap-2 font-semibold">
            <Bell className="size-4 text-primary" />
            إشعارات الطلبات على هذا الجهاز
          </h3>
          <p className="mt-1 text-sm text-muted-foreground" aria-live="polite">{status}</p>
        </div>
        <Button
          type="button"
          size="sm"
          variant={subscribed ? "outline" : "default"}
          disabled={!supported || checking || busy || (!subscribed && !configured)}
          onClick={() => void toggleSubscription()}
        >
          {busy || checking ? (
            <LoaderCircle className="ml-2 size-4 animate-spin" />
          ) : subscribed ? (
            <BellOff className="ml-2 size-4" />
          ) : (
            <Bell className="ml-2 size-4" />
          )}
          {checking ? "جارٍ الفحص…" : busy ? "جارٍ التحديث…" : subscribed ? "إيقاف الإشعارات" : configured ? "تفعيل الإشعارات" : "غير جاهزة"}
        </Button>
      </div>
    </section>
  );
}
