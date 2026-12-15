"use client";

import { useEffect, useRef, useState } from "react";
import { driverMode, STALE_MS, type DriverMode, type DriverPoint } from "./use-zone-drivers";

type Ring = [number, number][];
/* eslint-disable @typescript-eslint/no-explicit-any */
type G = any;

let loading: Promise<G> | null = null;
/** Google بيبلغ برفض المفتاح بعد التحميل كمان (gm_authFailure)، فنبلّغ كل خريطة مفتوحة. */
const authFailed = new Set<() => void>();
let authFailedOnce = false;

/** يحمّل Maps JavaScript API مرة واحدة. يرفض لو المفتاح مرفوض (gm_authFailure) أو السكريبت فشل. */
function loadMaps(key: string, lang: string): Promise<G> {
  const w = window as unknown as { google?: { maps?: G }; gm_authFailure?: () => void; __msMapsReady?: () => void };
  if (w.google?.maps?.Map) return Promise.resolve(w.google.maps);
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    w.gm_authFailure = () => {
      authFailedOnce = true;
      reject(new Error("maps auth failed"));
      authFailed.forEach((f) => f());
    };
    w.__msMapsReady = () => resolve(w.google!.maps);
    const s = document.createElement("script");
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=weekly&language=${lang}&region=EG&loading=async&callback=__msMapsReady`;
    s.async = true;
    s.onerror = () => reject(new Error("maps script failed"));
    document.head.appendChild(s);
  });
  loading.catch(() => { loading = null; });
  return loading;
}

/** يقرأ ألوان التوكنز من CSS علشان خرائط Google محتاجة ألوان صريحة. */
function token(name: string, fallback = "gray") {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

/**
 * التصميم A02/16: خريطة شوارع Google بحدود المنطقة ومواقع المناديب.
 * لو المفتاح اترفض أو السكريبت ما اتحملش، بنرجع للرسم المبسّط (onFail).
 */
export function GoogleLiveMap({ apiKey, lang, drivers, boundary, now, label, selected, onSelect, onFail }: {
  apiKey: string; lang: string; drivers: DriverPoint[]; boundary: Ring[]; now: number; label: string; selected?: string; onSelect: (id: string) => void; onFail: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [maps, setMaps] = useState<G>(null);
  const map = useRef<G>(null);
  const markers = useRef(new Map<string, G>());
  const polys = useRef<G[]>([]);
  const fitted = useRef(false);

  useEffect(() => {
    let alive = true;
    if (authFailedOnce) { onFail(); return; }
    authFailed.add(onFail);
    loadMaps(apiKey, lang).then((m) => alive && setMaps(m), () => alive && onFail());
    return () => { alive = false; authFailed.delete(onFail); };
  }, [apiKey, lang, onFail]);

  useEffect(() => {
    if (!maps || !box.current || map.current) return;
    map.current = new maps.Map(box.current, { center: { lat: 30.79, lng: 31.0 }, zoom: 12, disableDefaultUI: true, zoomControl: true, clickableIcons: false, gestureHandling: "cooperative" });
  }, [maps]);

  // حدود المنطقة
  useEffect(() => {
    if (!maps || !map.current) return;
    polys.current.forEach((p) => p.setMap(null));
    const stroke = token("--ms-mint-700");
    polys.current = boundary.map((r) => new maps.Polygon({ map: map.current, paths: r.map(([lng, lat]) => ({ lat, lng })), strokeColor: stroke, strokeWeight: 2, fillColor: token("--ms-mint-500"), fillOpacity: 0.08, clickable: false }));
    fitted.current = false;
  }, [maps, boundary]);

  // المناديب
  useEffect(() => {
    if (!maps || !map.current) return;
    const fill: Record<DriverMode, string> = { available: token("--ms-mint-500"), delivery: token("--ms-mint-200"), ride: token("--ms-neutral-900") };
    const seen = new Set<string>();
    for (const d of drivers) {
      seen.add(d.id);
      const stale = now - d.recordedAt > STALE_MS;
      const icon = { path: maps.SymbolPath.CIRCLE, scale: selected === d.id ? 10 : 8, fillColor: stale ? token("--ms-text-tertiary") : fill[driverMode(d)], fillOpacity: 1, strokeColor: selected === d.id ? token("--ms-mint-700") : "white", strokeWeight: selected === d.id ? 3 : 2 };
      let m = markers.current.get(d.id);
      if (!m) {
        m = new maps.Marker({ map: map.current, title: d.id });
        m.addListener("click", () => onSelect(d.id));
        markers.current.set(d.id, m);
      }
      m.setPosition({ lat: d.lat, lng: d.lng });
      m.setIcon(icon);
    }
    for (const [id, m] of markers.current) if (!seen.has(id)) { m.setMap(null); markers.current.delete(id); }
    if (!fitted.current && (boundary.length || drivers.length)) {
      const b = new maps.LatLngBounds();
      boundary.flat().forEach(([lng, lat]) => b.extend({ lat, lng }));
      drivers.forEach((d) => b.extend({ lat: d.lat, lng: d.lng }));
      map.current.fitBounds(b, 32);
      fitted.current = true;
    }
  }, [maps, drivers, boundary, now, selected, onSelect]);

  return <div ref={box} role="application" aria-label={label} data-testid="google-map" className="aspect-[800/520] w-full overflow-hidden rounded-lg bg-surface-muted" />;
}
