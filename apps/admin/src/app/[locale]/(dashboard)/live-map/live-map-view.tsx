"use client";

import { unwrap, type AdminDriver, type ZoneSummary } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, Card, EmptyState, FilterPill, PageHeader, Select } from "@masafa/ui";
import { orderRef } from "@masafa/utils";
import { Phone, Star, User } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useState } from "react";
import { StreetMap } from "./street-map";
import { Link } from "@/i18n/navigation";
import { useNumberFormat } from "@/lib/labels";
import { adminMocks } from "@/lib/mocks";
import { driverMode, STALE_MS, useZoneDrivers, type DriverMode, type DriverPoint } from "./use-zone-drivers";

/** ألوان التصميم 16: متاح نعناعي، في طلب نعناعي فاتح، في مشوار أسود. */
const MODE_FILL: Record<DriverMode, string> = { available: "var(--ms-mint-500)", delivery: "var(--ms-mint-200)", ride: "#18181B" };
const MOCK_DRIVER_NAMES = ["محمود سامي", "أحمد فتحي", "كريم يوسف", "عمرو حسن", "مصطفى عادل", "شريف نبيل"];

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
 * يظهر بدل خريطة الشوارع لو ما اتحملتش.
 */
function Plot({ drivers, boundary, now, label, selected, onSelect }: { drivers: DriverPoint[]; boundary: Ring[]; now: number; label: string; selected?: string; onSelect: (id: string) => void }) {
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
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="h-auto w-full rounded-lg bg-[#ECE7E2]">
      <defs>
        <pattern id="grid" width="64" height="64" patternUnits="userSpaceOnUse">
          <path d="M 64 0 L 0 0 0 64" fill="none" stroke="#fff" strokeWidth="6" />
        </pattern>
      </defs>
      <rect width={W} height={H} fill="url(#grid)" />
      {boundary.map((r, i) => (
        <polygon key={i} points={r.map(([x, y]) => `${px(x)},${py(y)}`).join(" ")} fill="var(--ms-mint-500)" fillOpacity={0.1} stroke="var(--ms-mint-700)" strokeWidth={1.5} strokeDasharray="6 5" />
      ))}
      {drivers.map((d) => {
        const stale = now - d.recordedAt > STALE_MS;
        return (
          <g
            key={d.id}
            data-testid="driver-dot"
            data-mode={driverMode(d)}
            className="cursor-pointer"
            onClick={() => onSelect(d.id)}
            style={{ transform: `translate(${px(d.lng)}px, ${py(d.lat)}px)`, transition: "transform 4s linear" }}
          >
            <title>{d.id}</title>
            {selected === d.id && <circle r={16} fill="none" stroke="var(--ms-mint-700)" strokeWidth={2} />}
            {!stale && <circle r={13} fill={MODE_FILL[driverMode(d)]} fillOpacity={0.2} />}
            <circle r={8} fill={stale ? "var(--ms-text-tertiary, #9a9a9a)" : MODE_FILL[driverMode(d)]} stroke="#fff" strokeWidth={2} />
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
  const { num } = useNumberFormat(locale as "ar" | "en");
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

  // «كل المناطق» (منطقة التتبع الافتراضية) ما لهاش حدود في /admin/zones: نرسم حدود كل المناطق علشان الخريطة ما تبقاش فاضية.
  const boundary = useMemo(
    () => (zone === DEFAULT_ZONE ? (zones.data ?? []).flatMap((z) => rings(z.boundary)) : rings(zones.data?.find((z) => z.id === zone)?.boundary)),
    [zones.data, zone],
  );
  const [mode, setMode] = useState<"" | DriverMode>("");
  const [mapsFailed, setMapsFailed] = useState(false);
  const onMapsFail = useCallback(() => setMapsFailed(true), []);
  const hints = useMemo(() => ({ ctrl: t("admin.liveMap.zoomCtrl"), cmd: t("admin.liveMap.zoomCmd"), touch: t("admin.liveMap.zoomTouch") }), [t]);
  const [picked, setPicked] = useState<string>();
  const active = drivers.filter((d) => now - d.recordedAt <= STALE_MS);
  const shown = mode ? drivers.filter((d) => driverMode(d) === mode) : drivers;
  const selected = shown.find((d) => d.id === picked) ?? shown.find((d) => driverMode(d) !== "available") ?? shown[0];
  const timeFmt = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", { timeStyle: "medium" });
  const stateTone = { live: "success", connecting: "info", reconnecting: "warning", unconfigured: "neutral", denied: "danger" } as const;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("admin.nav.liveMap")}
        subtitle={
          <span className="flex items-center gap-2">
            <Badge tone={stateTone[state]}>{t(`admin.liveMap.state.${state}`)}</Badge>
            {lastAt && <span>{t("admin.liveMap.lastUpdate", { time: timeFmt.format(lastAt) })}</span>}
          </span>
        }
        actions={
          <div className="flex flex-wrap items-end gap-3">
            <div role="group" aria-label={t("admin.liveMap.filter")} className="flex flex-wrap gap-2">
              {(["", "available", "delivery", "ride"] as const).map((m) => (
                <FilterPill key={m} selected={mode === m} onClick={() => setMode(m)}>
                  {t(`admin.liveMap.mode.${m || "all"}`)}
                </FilterPill>
              ))}
            </div>
            <div className="w-56">
              <Select label={t("admin.liveMap.zone")} value={zone} onChange={(e) => setZone(e.target.value)}>
                <option value={DEFAULT_ZONE}>{t("admin.liveMap.defaultZone")}</option>
                {zones.data?.map((z) => (
                  <option key={z.id} value={z.id}>{locale === "ar" ? z.nameAr : z.nameEn}</option>
                ))}
              </Select>
            </div>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_18rem]">
        <Card className="p-2">
          {state === "unconfigured" ? (
            <EmptyState title={t("admin.liveMap.unconfigured")} />
          ) : drivers.length === 0 && boundary.length === 0 ? (
            <EmptyState title={t("admin.liveMap.noDrivers")} />
          ) : (
            <div className="relative">
              {!mapsFailed ? (
                <StreetMap lang={locale} hints={hints} drivers={shown} boundary={boundary} now={now} label={t("admin.liveMap.mapLabel", { count: active.length })} selected={selected?.id} onSelect={setPicked} onFail={onMapsFail} />
              ) : (
                <Plot drivers={shown} boundary={boundary} now={now} label={t("admin.liveMap.mapLabel", { count: active.length })} selected={selected?.id} onSelect={setPicked} />
              )}
              {drivers.length === 0 && (
                <p role="status" className="ms-glass absolute inset-x-0 top-3 mx-auto w-fit rounded-full px-4 py-1.5 text-label font-semibold">{t("admin.liveMap.noDrivers")}</p>
              )}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-4 px-2 pt-2 text-caption text-muted">
            {(["available", "delivery", "ride"] as const).map((m) => (
              <span key={m} className="flex items-center gap-1.5">
                <span aria-hidden className="size-2.5 rounded-full" style={{ background: MODE_FILL[m] }} />
                {t(`admin.liveMap.mode.${m}`)}
              </span>
            ))}
            <span className="text-tertiary">{t(mapsFailed ? "admin.liveMap.mapNote" : "admin.liveMap.mapNoteLive")}</span>
          </div>
        </Card>
        <div className="flex flex-col gap-4">
          {selected ? <DriverCard key={selected.id} d={selected} now={now} index={drivers.indexOf(selected)} /> : null}
          <Card className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between">
              <span className="text-label text-muted">{t("admin.liveMap.activeNow")}</span>
              <span className="text-h2 font-bold tabular-nums" data-testid="active-count">{num(active.length)}</span>
            </div>
            <ul className="flex max-h-72 flex-col gap-1 overflow-auto" aria-label={t("admin.liveMap.list")}>
              {[...shown]
                .sort((a, b) => b.recordedAt - a.recordedAt)
                .map((d) => (
                  <li key={d.id}>
                    <button
                      type="button"
                      onClick={() => setPicked(d.id)}
                      aria-pressed={selected?.id === d.id}
                      className={`flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-label ${selected?.id === d.id ? "bg-black/5" : "hover:bg-black/[0.03]"}`}
                    >
                      <span className="flex items-center gap-2">
                        <span aria-hidden className="size-2.5 rounded-full" style={{ background: MODE_FILL[driverMode(d)] }} />
                        <span dir="ltr" className="font-mono text-caption" title={d.id}>…{d.id.slice(-6)}</span>
                      </span>
                      <span className={now - d.recordedAt > STALE_MS ? "text-tertiary" : "text-muted"}>
                        {t("admin.liveMap.secondsAgo", { s: num(Math.max(0, Math.round((now - d.recordedAt) / 1000))) })}
                      </span>
                    </button>
                  </li>
                ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}

/** بطاقة المندوب المختار (التصميم 16): الاسم والتقييم، الحالة، المهمة الحالية، آخر تحديث، اتصال والملف. */
function DriverCard({ d, now, index }: { d: DriverPoint; now: number; index: number }) {
  const t = useTranslations("admin.liveMap");
  const locale = useLocale() as "ar" | "en";
  const { num } = useNumberFormat(locale);
  const { api, mock } = useApi();
  const q = useQuery({
    queryKey: ["admin", "driver", d.id, mock],
    staleTime: 5 * 60_000,
    retry: false,
    queryFn: async (): Promise<Pick<AdminDriver, "fullName" | "phone" | "rating"> & { vehicle?: AdminDriver["vehicle"] }> =>
      mock
        ? { fullName: MOCK_DRIVER_NAMES[index % MOCK_DRIVER_NAMES.length]!, phone: `+2010000000${index}`, rating: 4.8 - index * 0.1, vehicle: { type: index % 2 ? "CAR" : "MOTORCYCLE" } }
        : (unwrap(await api.GET("/admin/drivers/{id}", { params: { path: { id: d.id } } })) as unknown as AdminDriver),
  });
  const m = driverMode(d);
  const job = d.jobType === "order" && d.jobNumber ? orderRef(d.jobNumber) : d.jobType ? t(`job.${d.jobType}`) : "—";
  const secs = Math.max(0, Math.round((now - d.recordedAt) / 1000));
  return (
    <Card className="flex flex-col gap-3" role="region" aria-label={t("driverCard")}>
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-full bg-[var(--ms-mint-50)] text-[var(--ms-mint-700)]"><User className="size-5" aria-hidden /></span>
        <div className="flex min-w-0 flex-col">
          <span className="truncate font-bold">{q.data?.fullName ?? `…${d.id.slice(-6)}`}</span>
          <span className="flex items-center gap-1 text-caption text-muted">
            {q.data?.vehicle?.type ? (t.has(`vehicle.${q.data.vehicle.type}`) ? t(`vehicle.${q.data.vehicle.type}`) : q.data.vehicle.type) : null}
            {q.data?.rating ? <><span aria-hidden>·</span>{num(Math.round(q.data.rating * 10) / 10)}<Star className="size-3 fill-current" aria-hidden /></> : null}
          </span>
        </div>
      </div>
      <span className="rounded-full py-1 text-center text-label font-semibold" style={{ background: MODE_FILL[m], color: m === "ride" ? "#fff" : "#000" }}>
        {t(`mode.${m}`)}
      </span>
      <dl className="grid grid-cols-2 gap-y-1.5 text-label">
        <dt className="text-muted">{t("currentJob")}</dt><dd className="text-end font-semibold" dir="ltr">{job}</dd>
        <dt className="text-muted">{t("lastSeen")}</dt><dd className="text-end">{t("secondsAgo", { s: num(secs) })}</dd>
      </dl>
      <div className="grid grid-cols-2 gap-2">
        {q.data?.phone ? (
          <a href={`tel:${q.data.phone}`} className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border border-border bg-white text-label font-semibold">
            <Phone className="size-4" aria-hidden />{t("call")}
          </a>
        ) : <span />}
        <Link href={`/drivers?id=${d.id}`} className="inline-flex min-h-10 items-center justify-center rounded-full bg-black text-label font-semibold text-white">{t("profile")}</Link>
      </div>
    </Card>
  );
}
