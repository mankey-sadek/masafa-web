"use client";

import { useCallback, useMemo, useRef } from "react";
import { readPrefs, type AlertSound } from "./merchant-prefs";

/** نغمات التنبيه: [التردد، بداية كل نغمة بالثواني] */
const TONES: Record<AlertSound, { freq: number[]; at: number[] }> = {
  bell: { freq: [880, 880, 880], at: [0, 0.25, 0.5] },
  chime: { freq: [660, 880, 1100], at: [0, 0.18, 0.36] },
  beep: { freq: [1200, 1200], at: [0, 0.3] },
};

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

  const play = useCallback((sound?: AlertSound) => {
    const ctx = ctxRef.current;
    if (!ctx || ctx.state !== "running") return false;
    const tone = TONES[sound ?? readPrefs().sound] ?? TONES.bell;
    tone.at.forEach((offset, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = tone.freq[i]!;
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
