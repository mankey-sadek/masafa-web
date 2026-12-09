"use client";

import { useEffect, useRef, useState } from "react";

export type StoreSocketState = "off" | "connecting" | "live" | "reconnecting";
export interface StoreOrderEvent { orderId: string; status?: string; number?: number }

const WS_URL = process.env.NEXT_PUBLIC_TRACKING_WS_URL;
const frame = (type: string, data?: unknown, id?: string) => JSON.stringify({ v: 1, type, ts: Date.now(), ...(id ? { id } : {}), ...(data ? { data } : {}) });

async function wsToken(): Promise<{ token: string; expiresAt: number } | null> {
  const res = await fetch("/api/session/ws-token", { method: "POST", cache: "no-store" });
  return res.ok ? res.json() : null;
}

/**
 * أحداث طلبات المتجر لحظيًا من خدمة التتبع: قناة store:<storeId> (يتحقق الخادم أن storeIds في الرمز تضمها).
 * إطار order.updated { channel, order_id, number?, status?, event } (platform-services PR 49) يستدعي onEvent فورًا؛ الاستطلاع الدوري يبقى احتياطيًا. لو الخادم لا يدعم القناة بعد
 * (error/forbidden) نتوقف بهدوء ونكمل بالاستطلاع.
 */
export function useStoreEvents(storeId: string, enabled: boolean, onEvent: (e: StoreOrderEvent) => void) {
  const [state, setState] = useState<StoreSocketState>("off");
  const cb = useRef(onEvent);
  cb.current = onEvent;

  useEffect(() => {
    if (!enabled || !WS_URL) {
      setState("off");
      return;
    }
    let ws: WebSocket | null = null;
    let closed = false;
    let attempt = 0;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let renew: ReturnType<typeof setTimeout> | undefined;

    const scheduleRenew = (expiresAt: number) => {
      clearTimeout(renew);
      renew = setTimeout(async () => {
        const t = await wsToken().catch(() => null);
        if (t && ws?.readyState === WebSocket.OPEN) {
          ws.send(frame("auth", { token: t.token, as: "merchant" }, "renew"));
          scheduleRenew(t.expiresAt);
        }
      }, Math.max(10_000, (expiresAt - Date.now()) * 0.8));
    };
    const reconnect = () => {
      if (closed) return;
      setState("reconnecting");
      retry = setTimeout(connect, Math.min(30, 2 ** attempt++) * 1000 * (0.7 + Math.random() * 0.6));
    };
    async function connect() {
      const t = await wsToken().catch(() => null);
      if (closed) return;
      if (!t) return reconnect();
      ws = new WebSocket(`${WS_URL}?as=merchant`);
      ws.onopen = () => ws?.send(frame("auth", { token: t.token, as: "merchant" }));
      ws.onmessage = (ev) => {
        let msg: { type?: string; data?: Record<string, unknown> };
        try {
          msg = JSON.parse(String(ev.data));
        } catch {
          return;
        }
        if (msg.type === "welcome") {
          attempt = 0;
          ws?.send(frame("subscribe", { channel: `store:${storeId}` }, "sub"));
          scheduleRenew(Number(msg.data?.token_expires_at) || t.expiresAt);
        } else if (msg.type === "ack" && msg.data?.ref === "sub") {
          setState("live");
          // لا إعادة إرسال للأحداث الفائتة: نعيد الجلب عند كل اتصال
          cb.current({ orderId: "" });
        } else if (msg.type?.startsWith("order.") && msg.data) {
          const d = msg.data as { orderId?: string; order_id?: string; status?: string; number?: number };
          cb.current({ orderId: String(d.orderId ?? d.order_id ?? ""), status: d.status, number: d.number });
        } else if (msg.type === "error") {
          // القناة غير مدعومة أو ممنوعة: نكمل بالاستطلاع
          closed = true;
          setState("off");
          ws?.close(1000);
        }
      };
      ws.onclose = (ev) => {
        clearTimeout(renew);
        if (closed || ev.code === 1000 || ev.code === 4002 || ev.code === 1008) return;
        reconnect();
      };
    }
    setState("connecting");
    void connect();
    return () => {
      closed = true;
      clearTimeout(retry);
      clearTimeout(renew);
      ws?.close(1000);
    };
  }, [storeId, enabled]);

  return state;
}
