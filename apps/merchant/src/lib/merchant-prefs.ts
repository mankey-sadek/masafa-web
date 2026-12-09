"use client";

import { useCallback, useEffect, useState } from "react";

/** تفضيلات التاجر على هذا الجهاز (التصميم M09). تُحفظ محليًا لأنها تخص جهاز الكاشير. */
export type AlertSound = "bell" | "chime" | "beep";
export type MerchantPrefs = { repeat: boolean; browser: boolean; outOfStock: boolean; sound: AlertSound; autoPrint: boolean };

export const PREFS_KEY = "ms_merchant_prefs";
export const DEFAULT_PREFS: MerchantPrefs = { repeat: true, browser: true, outOfStock: true, sound: "bell", autoPrint: false };

export function readPrefs(): MerchantPrefs {
  if (typeof window === "undefined") return DEFAULT_PREFS;
  try {
    return { ...DEFAULT_PREFS, ...(JSON.parse(localStorage.getItem(PREFS_KEY) ?? "{}") as Partial<MerchantPrefs>) };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function useMerchantPrefs() {
  const [prefs, setPrefs] = useState<MerchantPrefs>(DEFAULT_PREFS);
  useEffect(() => {
    setPrefs(readPrefs());
    const sync = (e: StorageEvent) => e.key === PREFS_KEY && setPrefs(readPrefs());
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  const save = useCallback((p: MerchantPrefs) => {
    localStorage.setItem(PREFS_KEY, JSON.stringify(p));
    setPrefs(p);
  }, []);
  return { prefs, save };
}
