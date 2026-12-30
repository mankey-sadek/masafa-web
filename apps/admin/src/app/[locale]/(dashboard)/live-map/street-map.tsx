"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import theme from "@masafa/tokens/map-theme.json";
import type { GeoJSONSource, LayerSpecification, Map as MapLibreMap, Marker, StyleSpecification } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import { driverMode, STALE_MS, type DriverMode, type DriverPoint } from "./use-zone-drivers";

type Ring = [number, number][];
type MapLibre = typeof import("maplibre-gl");

/** خرائط OpenFreeMap (بيانات OpenStreetMap): بلا مفتاح ولا رسوم. الخدمة بلا ضمان، فلو وقفت بنرجع للرسم المبسّط. */
const STYLE_URL = "https://tiles.openfreemap.org/styles/bright";
const LOAD_TIMEOUT_MS = 15_000;

let rtlReady = false;
async function loadMapLibre(): Promise<MapLibre> {
  const m = await import("maplibre-gl");
  const lib = ((m as unknown as { default?: MapLibre }).default ?? m) as MapLibre;
  if (!rtlReady) {
    rtlReady = true;
    // من غيره الحروف العربية بتطلع مفصولة ومعكوسة. الإضافة بتتحمل جوه worker فلازم عنوان كامل.
    const plugin = new URL("@mapbox/mapbox-gl-rtl-text/mapbox-gl-rtl-text.min.js", import.meta.url);
    lib.setRTLTextPlugin(new URL(plugin, window.location.href).href, false).catch(() => { rtlReady = false; });
  }
  return lib;
}

type Rule = { match: string; type?: string; minzoom?: number; paint?: Record<string, unknown>; layout?: Record<string, unknown> };

/**
 * ألوان الخريطة «نعناعي» (map-theme.json، نفس ملف التطبيقات: masafa_core/assets/map/theme.json)،
 * وأسماء الشوارع بلغة اللوحة بدل «لاتيني + محلي». أرقام الطرق (ref) زي ما هي.
 */
function branded(style: StyleSpecification, lang: string): StyleSpecification {
  return {
    ...style,
    layers: style.layers.map((layer) => {
      const l = (theme as Rule[])
        .filter((r) => new RegExp(r.match).test(layer.id) && (!r.type || r.type === layer.type))
        .reduce((acc, r) => ({ ...acc, ...(r.minzoom != null && { minzoom: r.minzoom }), paint: { ...acc.paint, ...r.paint }, layout: { ...acc.layout, ...r.layout } }) as LayerSpecification, layer);
      if (l.type !== "symbol") return l;
      const text = l.layout?.["text-field"];
      if (!text || !JSON.stringify(text).includes("name")) return l;
      return { ...l, layout: { ...l.layout, "text-field": ["coalesce", ["get", `name:${lang}`], ["get", "name"]] } };
    }),
  };
}

/** ألوان التوكنز من CSS: طبقات الخريطة محتاجة ألوان صريحة. */
function token(name: string, fallback = "gray") {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

const FILL: Record<DriverMode, string> = { available: "var(--ms-mint-500)", delivery: "var(--ms-mint-200)", ride: "var(--ms-neutral-900)" };

/**
 * التصميم A02/16: خريطة شوارع بحدود المنطقة ومواقع المناديب.
 * لو الخريطة ما اتحملتش (الخدمة واقفة أو المتصفح بلا WebGL) بنرجع للرسم المبسّط (onFail).
 */
export function StreetMap({ lang, drivers, boundary, now, label, hints, selected, onSelect, onFail }: {
  lang: string; drivers: DriverPoint[]; boundary: Ring[]; now: number; label: string; hints: { ctrl: string; cmd: string; touch: string };
  selected?: string; onSelect: (id: string) => void; onFail: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState<{ lib: MapLibre; map: MapLibreMap } | null>(null);
  const markers = useRef(new Map<string, Marker>());
  const fitted = useRef(false);
  const { ctrl, cmd, touch } = hints;

  useEffect(() => {
    let alive = true;
    let map: MapLibreMap | undefined;
    const dots = markers.current;
    const fail = () => { if (alive) onFail(); };
    const timer = setTimeout(fail, LOAD_TIMEOUT_MS);
    (async () => {
      const [lib, res] = await Promise.all([loadMapLibre(), fetch(STYLE_URL)]);
      if (!res.ok) throw new Error(`map style ${res.status}`);
      const style = branded((await res.json()) as StyleSpecification, lang);
      if (!alive || !box.current) return;
      map = new lib.Map({
        container: box.current,
        style,
        center: [31.0, 30.79],
        zoom: 11,
        cooperativeGestures: true,
        dragRotate: false,
        locale: {
          "CooperativeGesturesHandler.WindowsHelpText": ctrl,
          "CooperativeGesturesHandler.MacHelpText": cmd,
          "CooperativeGesturesHandler.MobileHelpText": touch,
        },
      });
      map.addControl(new lib.NavigationControl({ showCompass: false }));
      map.once("load", () => {
        clearTimeout(timer);
        if (alive && map) setReady({ lib, map });
      });
    })().catch(fail);
    return () => {
      alive = false;
      clearTimeout(timer);
      dots.clear();
      fitted.current = false;
      setReady(null);
      map?.remove();
    };
  }, [lang, ctrl, cmd, touch, onFail]);

  // حدود المنطقة
  useEffect(() => {
    if (!ready) return;
    const { map } = ready;
    const data = {
      type: "FeatureCollection" as const,
      features: boundary.map((r) => ({ type: "Feature" as const, properties: {}, geometry: { type: "Polygon" as const, coordinates: [r] } })),
    };
    const source = map.getSource<GeoJSONSource>("zone");
    if (source) source.setData(data);
    else {
      map.addSource("zone", { type: "geojson", data });
      map.addLayer({ id: "zone-fill", type: "fill", source: "zone", paint: { "fill-color": token("--ms-mint-500"), "fill-opacity": 0.08 } });
      map.addLayer({ id: "zone-line", type: "line", source: "zone", paint: { "line-color": token("--ms-mint-700"), "line-width": 2 } });
    }
    fitted.current = false;
  }, [ready, boundary]);

  // المناديب
  useEffect(() => {
    if (!ready) return;
    const { lib, map } = ready;
    const seen = new Set<string>();
    for (const d of drivers) {
      seen.add(d.id);
      let m = markers.current.get(d.id);
      if (!m) {
        const el = document.createElement("button");
        el.type = "button";
        el.title = d.id;
        el.dataset.testid = "driver-dot";
        el.className = "cursor-pointer rounded-full border-2 border-white shadow-md outline-1 outline-[var(--ms-neutral-900)]";
        el.addEventListener("click", () => onSelect(d.id));
        m = new lib.Marker({ element: el }).setLngLat([d.lng, d.lat]).addTo(map);
        markers.current.set(d.id, m);
      }
      m.setLngLat([d.lng, d.lat]);
      const on = selected === d.id;
      const el = m.getElement();
      el.dataset.mode = driverMode(d);
      el.setAttribute("aria-label", `…${d.id.slice(-6)}`);
      el.setAttribute("aria-pressed", String(on));
      Object.assign(el.style, {
        width: on ? "24px" : "20px",
        height: on ? "24px" : "20px",
        zIndex: on ? "1" : "0",
        background: now - d.recordedAt > STALE_MS ? "var(--ms-text-tertiary)" : FILL[driverMode(d)],
        borderColor: on ? "var(--ms-mint-700)" : "white",
      });
    }
    for (const [id, m] of markers.current) if (!seen.has(id)) { m.remove(); markers.current.delete(id); }
    if (!fitted.current && (boundary.length || drivers.length)) {
      const b = new lib.LngLatBounds();
      boundary.flat().forEach((p) => b.extend(p));
      drivers.forEach((d) => b.extend([d.lng, d.lat]));
      map.fitBounds(b, { padding: 32, maxZoom: 16, animate: false });
      fitted.current = true;
    }
  }, [ready, drivers, boundary, now, selected, onSelect]);

  return <div ref={box} role="region" aria-label={label} data-testid="street-map" data-ready={!!ready} className="aspect-[800/520] w-full overflow-hidden rounded-lg bg-surface-muted" />;
}
