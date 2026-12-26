"use client";

import { useCallback, useEffect, useRef } from "react";

/** نغمة تنبيه المشرف. المتصفح يمنع الصوت قبل أول تفاعل، فنجهّزه مع أول ضغطة في اللوحة. */
export function useAlertSound() {
  const ctx = useRef<AudioContext | null>(null);
  useEffect(() => {
    const unlock = () => {
      ctx.current ??= new AudioContext();
      void ctx.current.resume();
    };
    document.addEventListener("pointerdown", unlock, { once: true });
    document.addEventListener("keydown", unlock, { once: true });
    return () => {
      document.removeEventListener("pointerdown", unlock);
      document.removeEventListener("keydown", unlock);
      void ctx.current?.close();
      ctx.current = null;
    };
  }, []);
  return useCallback(() => {
    const c = ctx.current;
    if (!c || c.state !== "running") return;
    [880, 660, 880].forEach((freq, i) => {
      const at = c.currentTime + i * 0.25;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.25, at);
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.2);
      osc.connect(gain).connect(c.destination);
      osc.start(at);
      osc.stop(at + 0.2);
    });
  }, []);
}
