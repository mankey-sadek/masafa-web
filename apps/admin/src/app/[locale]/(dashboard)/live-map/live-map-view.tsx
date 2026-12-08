"use client";

import { unwrap, type ZoneSummary } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, Card, EmptyState, Select } from "@masafa/ui";
import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { adminMocks } from "@/lib/mocks";
import { STALE_MS, useZoneDrivers, type DriverPoint } from "./use-zone-drivers";

/** المنطقة الافتراضية في خدمة التتبع للمناديب بلا منطقة (DEFAULT_ZONE). */
const DEFAULT_ZONE = "tagamoa5";
const W = 800;
const H = 520;
const PAD = 32;

type Ring = [number, number][];
function rings(boundary: ZoneSummary["boundary"]): Ring[] {
  if (!boundary) return [];
  const c = boundary.coordinates as unknown;
  if (boundary.type === "Polygon") return [((c as Ring[])[0] ?? [])];
  if (boundary.type === "MultiPolygon") return (c as Ring[][]).map((p) => p[0] ?? []);
  return [];
}

/**
 * رسم بسيط بلا خرائط خارجية: حدود المنطقة ومواقع المناديب بإسقاط خطي داخل إطار.
 * يكفي لمتابعة التوزيع والحركة إلى أن يتوفر مفتاح Google Maps للويب.
 */
function Plot({ drivers, boundary, now, label }: { drivers: DriverPoint[]; boundary: Ring[]; now: number; label: string }) {
  const pts = [...boundary.flat(), ...drivers.map((d) => [d.lng, d.lat] as [number, number])];
  if (pts.length === 0) return null;
  let [minX, maxX, minY, maxY] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const [x, y] of pts) {
    minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  const span = Math.max(maxX - minX, maxY - minY, 0.01);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const scale = Math.min(W - 2 * PAD, H - 2 * PAD) / span;
  const px = (lng: number) => W / 2 + (lng - cx) * scale;
  const py = (lat: number) => H / 2 - (lat - cy) * scale;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="h-auto w-full rounded-md bg-surface-muted">
      <defs>
        <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
          <path d="M 40 0 L 0 0 0 40" fill="none" stroke="var(--ms-border)" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width={W} height={H} fill="url(#grid)" />
      {boundary.map((r, i) => (
        <polygon key={i} points={r.map(([x, y]) => `${px(x)},${py(y)}`).join(" ")} fill="var(--ms-brand-soft)" fillOpacity={0.5} stroke="var(--ms-brand)" strokeWidth={2} />
      ))}
      {drivers.map((d) => {
        const stale = now - d.recordedAt > STALE_MS;
        return (
          <g
            key={d.id}
            data-testid="driver-dot"
            style={{ transform: `translate(${px(d.lng)}px, ${py(d.lat)}px)`, transition: "transform 4s linear" }}
          >
            <title>{d.id}</title>
            {!stale && <circle r={14} fill="var(--ms-brand)" fillOpacity={0.18} />}
            <circle r={8} fill={stale ? "var(--ms-text-tertiary, #9a9a9a)" : "var(--ms-brand)"} stroke="#fff" strokeWidth={2} />
            {d.heading != null && !stale && (
              <path d="M0,-15 L4,-9 L-4,-9 Z" fill="var(--ms-primary)" style={{ transform: `rotate(${d.heading}deg)`, transition: "transform 240ms" }} />
            )}
          </g>
        );
      })}
    </svg>
  );
}

export function LiveMapView() {
  const t = useTranslations();
  const locale = useLocale();
  const { api, mock } = useApi();
  const zones = useQuery({
    queryKey: ["admin", "zones", mock],
    queryFn: async (): Promise<ZoneSummary[]> => (mock ? adminMocks.zones() : (unwrap(await api.GET("/admin/zones")) as unknown as ZoneSummary[])),
  });
  const [zone, setZone] = useState(DEFAULT_ZONE);
  const { drivers, state, lastAt } = useZoneDrivers(zone, mock);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 1_000);
    return () => clearInterval(i);
  }, []);

  const boundary = useMemo(() => rings(zones.data?.find((z) => z.id === zone)?.boundary), [zones.data, zone]);
  const active = drivers.filter((d) => now - d.recordedAt <= STALE_MS);
  const timeFmt = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", { timeStyle: "medium" });
  const stateTone = { live: "success", connecting: "info", reconnecting: "warning", unconfigured: "neutral", denied: "danger" } as const;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-h1 font-bold">{t("admin.nav.liveMap")}</h1>
          <div className="flex items-center gap-2 text-label text-muted">
            <Badge tone={stateTone[state]}>{t(`admin.liveMap.state.${state}`)}</Badge>
            {lastAt && <span>{t("admin.liveMap.lastUpdate", { time: timeFmt.format(lastAt) })}</span>}
          </div>
        </div>
        <div className="w-64">
          <Select label={t("admin.liveMap.zone")} value={zone} onChange={(e) => setZone(e.target.value)}>
            <option value={DEFAULT_ZONE}>{t("admin.liveMap.defaultZone")}</option>
            {zones.data?.map((z) => (
              <option key={z.id} value={z.id}>{locale === "ar" ? z.nameAr : z.nameEn}</option>
            ))}
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_18rem]">
        <Card className="p-2">
          {state === "unconfigured" ? (
            <EmptyState title={t("admin.liveMap.unconfigured")} />
          ) : drivers.length === 0 && boundary.length === 0 ? (
            <EmptyState title={t("admin.liveMap.noDrivers")} />
          ) : (
            <Plot drivers={drivers} boundary={boundary} now={now} label={t("admin.liveMap.mapLabel", { count: active.length })} />
          )}
          <p className="px-2 pt-2 text-caption text-tertiary">{t("admin.liveMap.mapNote")}</p>
        </Card>
        <Card className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between">
            <span className="text-label text-muted">{t("admin.liveMap.activeNow")}</span>
            <span className="text-h2 font-bold tabular-nums" data-testid="active-count">{active.length}</span>
          </div>
          <ul className="flex max-h-96 flex-col gap-2 overflow-auto" aria-label={t("admin.liveMap.list")}>
            {drivers
              .sort((a, b) => b.recordedAt - a.recordedAt)
              .map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-2 text-label">
                  <span dir="ltr" className="font-mono text-caption" title={d.id}>…{d.id.slice(-6)}</span>
                  <span className={now - d.recordedAt > STALE_MS ? "text-tertiary" : "text-muted"}>
                    {t("admin.liveMap.secondsAgo", { s: Math.max(0, Math.round((now - d.recordedAt) / 1000)) })}
                  </span>
                </li>
              ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
