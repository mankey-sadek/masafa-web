"use client";

import { useCallback, useMemo, useRef } from "react";

/**
 * تنبيه صوتي للطلب الجديد. المتصفحات تمنع الصوت قبل أول تفاعل،
 * لذا يجب استدعاء unlock() من ضغطة زر (مثل "بدء استقبال الطلبات").
 * في المرحلة 3 يُستدعى play() عند وصول حدث order.created عبر WebSocket.
 */
export function useNewOrderAlert() {
  const ctxRef = useRef<AudioContext | null>(null);

  const unlock = useCallback(async () => {
    ctxRef.current ??= new AudioContext();
    if (ctxRef.current.state === "suspended") await ctxRef.current.resume();
  }, []);

  const play = useCallback(() => {
    const ctx = ctxRef.current;
    if (!ctx || ctx.state !== "running") return false;
    [0, 0.25, 0.5].forEach((offset) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.25, ctx.currentTime + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + offset + 0.2);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + offset);
      osc.stop(ctx.currentTime + offset + 0.2);
    });
    return true;
  }, []);

  return useMemo(() => ({ unlock, play }), [unlock, play]);
}
