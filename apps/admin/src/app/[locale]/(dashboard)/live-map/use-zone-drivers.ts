"use client";

import { useEffect, useRef, useState } from "react";

export interface DriverPoint {
  id: string;
  lat: number;
  lng: number;
  heading?: number;
  recordedAt: number;
  /** حقول اختيارية في إطار zone (طلب لخدمة التتبع): الحالة والمهمة الحالية. */
  status?: "available" | "busy" | "offline";
  jobType?: "order" | "ride" | "parcel";
  jobId?: string;
  jobNumber?: number;
}
export type DriverMode = "available" | "delivery" | "ride";
/** متاح / في طلب (طلب أو طرد) / في مشوار؛ بلا حالة من الخدمة نعدّه متاحًا. */
export const driverMode = (d: DriverPoint): DriverMode =>
  d.jobType === "ride" ? "ride" : d.jobType || d.status === "busy" ? "delivery" : "available";
export type SocketState = "connecting" | "live" | "reconnecting" | "unconfigured" | "denied";

const WS_URL = process.env.NEXT_PUBLIC_TRACKING_WS_URL;
/** مندوب لم يرسل موقعًا منذ 30 ثانية يخرج من المتاحين، وبعد دقيقتين نخفيه من الخريطة. */
export const STALE_MS = 30_000;
const DROP_MS = 120_000;

async function wsToken(): Promise<{ token: string; expiresAt: number } | null> {
  const res = await fetch("/api/session/ws-token", { method: "POST", cache: "no-store" });
  return res.ok ? res.json() : null;
}

const frame = (type: string, data?: unknown, id?: string) => JSON.stringify({ v: 1, type, ts: Date.now(), ...(id ? { id } : {}), ...(data ? { data } : {}) });

/**
 * يشترك في قناة zone:<zone> بخدمة التتبع (contracts/tracking/ws-protocol.md):
 * auth في أول رسالة، تجديد الرمز عند 80% من مدته، وإعادة اتصال بتباطؤ أُسّي 1→30 ثانية ±30%.
 */
export function useZoneDrivers(zone: string, mock: boolean) {
  const [drivers, setDrivers] = useState<Record<string, DriverPoint>>({});
  const [state, setState] = useState<SocketState>("connecting");
  const [lastAt, setLastAt] = useState<number>();
  const upsert = useRef((p: DriverPoint) => {
    setDrivers((d) => ({ ...d, [p.id]: p }));
    setLastAt(Date.now());
  });

  // تنظيف الغائبين
  useEffect(() => {
    const t = setInterval(() => {
      const now = Date.now();
      setDrivers((d) => {
        const keep = Object.values(d).filter((p) => now - p.recordedAt < DROP_MS);
        return keep.length === Object.keys(d).length ? d : Object.fromEntries(keep.map((p) => [p.id, p]));
      });
    }, 5_000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    setDrivers({});
    if (mock) return startMock(upsert.current, setState);
    if (!WS_URL) {
      setState("unconfigured");
      return;
    }
    let ws: WebSocket | null = null;
    let closed = false;
    let attempt = 0;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let renew: ReturnType<typeof setTimeout> | undefined;

    const scheduleRenew = (expiresAt: number) => {
      clearTimeout(renew);
      const ms = Math.max(10_000, (expiresAt - Date.now()) * 0.8);
      renew = setTimeout(async () => {
        const t = await wsToken().catch(() => null);
        if (t && ws?.readyState === WebSocket.OPEN) {
          ws.send(frame("auth", { token: t.token, as: "admin" }, "renew"));
          scheduleRenew(t.expiresAt);
        }
      }, ms);
    };

    const reconnect = () => {
      if (closed) return;
      setState("reconnecting");
      const base = Math.min(30, 2 ** attempt++) * 1000;
      retry = setTimeout(connect, base * (0.7 + Math.random() * 0.6));
    };

    async function connect() {
      const t = await wsToken().catch(() => null);
      if (closed) return;
      if (!t) return reconnect();
      ws = new WebSocket(`${WS_URL}?as=admin`);
      ws.onopen = () => ws?.send(frame("auth", { token: t.token, as: "admin" }));
      ws.onmessage = (ev) => {
        let msg: { type?: string; data?: Record<string, unknown> };
        try {
          msg = JSON.parse(String(ev.data));
        } catch {
          return;
        }
        if (msg.type === "welcome") {
          attempt = 0;
          setState("live");
          ws?.send(frame("subscribe", { channel: `zone:${zone}` }, "sub"));
          scheduleRenew(Number(msg.data?.token_expires_at) || t.expiresAt);
        } else if (msg.type === "driver.location" && msg.data) {
          const d = msg.data as { driver_id: string; lat: number; lng: number; heading?: number; recorded_at: number; status?: DriverPoint["status"]; job_type?: DriverPoint["jobType"]; job_id?: string; job_number?: number };
          upsert.current({ id: d.driver_id, lat: d.lat, lng: d.lng, heading: d.heading, recordedAt: d.recorded_at || Date.now(), status: d.status, jobType: d.job_type ?? undefined, jobId: d.job_id ?? undefined, jobNumber: d.job_number ?? undefined });
        } else if (msg.type === "error" && msg.data?.code === "forbidden") {
          closed = true;
          setState("denied");
          ws?.close(1000);
        }
      };
      ws.onclose = (ev) => {
        clearTimeout(renew);
        if (ev.code === 1000 || ev.code === 4002 || ev.code === 1008) return;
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
  }, [zone, mock]);

  return { drivers: Object.values(drivers), state, lastAt };
}

/** وضع البيانات التجريبية: 6 مناديب يتحركون حول التجمع الخامس كل 4 ثوانٍ. */
function startMock(upsert: (p: DriverPoint) => void, setState: (s: SocketState) => void) {
  setState("live");
  const pts = Array.from({ length: 6 }, (_, i) => ({
    id: `00000000-0000-4000-8000-0000000000${(i + 1).toString(16).padStart(2, "0")}`,
    lat: 30.0 + (i % 3) * 0.012,
    lng: 31.44 + Math.floor(i / 3) * 0.03 + i * 0.004,
    heading: i * 60,
    ...([{}, { status: "busy", jobType: "order", jobId: "order-1", jobNumber: 10001 }, { status: "busy", jobType: "ride", jobId: "ride-1" }, {}, { status: "busy", jobType: "parcel", jobId: "parcel-1" }, { status: "busy", jobType: "ride", jobId: "ride-2" }] as Partial<DriverPoint>[])[i],
  }));
  const tick = () => {
    for (const p of pts) {
      const rad = (p.heading * Math.PI) / 180;
      p.lat += Math.cos(rad) * 0.0008;
      p.lng += Math.sin(rad) * 0.0008;
      if (Math.random() < 0.3) p.heading = (p.heading + 40) % 360;
      upsert({ ...p, recordedAt: Date.now() });
    }
  };
  tick();
  const t = setInterval(tick, 4_000);
  return () => clearInterval(t);
}
