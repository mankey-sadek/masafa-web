"use client";

import { useCallback, useEffect, useState } from "react";

type Permission = "default" | "granted" | "denied" | "unsupported";

/**
 * إشعار نظام من المتصفح، يظهر والأدمن في تبويب أو برنامج تاني طالما لوحة الإدارة مفتوحة.
 * الإذن لازم يتطلب بضغطة من المستخدم.
 */
export function useDesktopNotice() {
  const [permission, setPermission] = useState<Permission>("unsupported");
  useEffect(() => { if ("Notification" in window) setPermission(Notification.permission); }, []);
  const ask = useCallback(async () => setPermission(await Notification.requestPermission()), []);
  const show = useCallback((n: { id: string; title: string; body: string; onClick: () => void }) => {
    if (!("Notification" in window) || Notification.permission !== "granted" || document.hasFocus()) return;
    try {
      const x = new Notification(n.title, { body: n.body, tag: n.id, requireInteraction: true });
      x.onclick = () => { window.focus(); n.onClick(); x.close(); };
    } catch { /* كروم أندرويد مابيدعمهاش من الصفحة */ }
  }, []);
  return { permission, ask, show };
}
