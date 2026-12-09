"use client";

import { ApiError, unwrap, type ZoneInput, type ZoneSummary } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, Button, Card, CardTitle, EmptyState, ErrorState, Input, LoadingState, PageHeader, Switch, Textarea } from "@masafa/ui";
import { Plus } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { formatMoney, parsePounds } from "@masafa/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { adminMocks } from "@/lib/mocks";

/** يقبل Polygon أو MultiPolygon أو Feature/FeatureCollection بشكل واحد منها */
export function parseBoundary(text: string): { type: "Polygon" | "MultiPolygon"; coordinates: unknown } | null {
  try {
    let g = JSON.parse(text) as { type?: string; geometry?: unknown; features?: { geometry?: unknown }[]; coordinates?: unknown };
    if (g.type === "FeatureCollection" && g.features?.length === 1) g = g.features[0]!.geometry as typeof g;
    if (g.type === "Feature") g = g.geometry as typeof g;
    if ((g.type === "Polygon" || g.type === "MultiPolygon") && Array.isArray(g.coordinates)) return { type: g.type, coordinates: g.coordinates };
  } catch {
    /* غير صالح */
  }
  return null;
}

const pounds = (p?: number) => (p == null ? "" : String(p / 100));

type Pt = [number, number];
type Ring = Pt[];
function rings(boundary?: ZoneSummary["boundary"] | null): Ring[] {
  if (!boundary) return [];
  const c = boundary.coordinates as unknown;
  if (boundary.type === "Polygon") return [((c as Ring[])[0] ?? [])];
  if (boundary.type === "MultiPolygon") return (c as Ring[][]).map((p) => p[0] ?? []);
  return [];
}
const W = 800;
const H = 540;
const PAD = 40;
/** التجمع الخامس تقريبًا، لو مفيش مناطق لسه. */
const FALLBACK: Pt[] = [[31.42, 29.99], [31.52, 30.07]];

/**
 * خريطة مبسطة (شبكة شوارع) بإسقاط خطي: كل المناطق، والمختارة بحدود سوداء ونقاط زي التصميم.
 * في وضع الرسم كل ضغطة تضيف نقطة (lng/lat) لحد ما يتوفر مفتاح Google Maps للويب.
 */
function ZoneMap({ zones, selected, draft, drawing, onAdd, label }: { zones: ZoneSummary[]; selected?: string; draft: Ring; drawing: boolean; onAdd: (p: Pt) => void; label: string }) {
  const all = zones.flatMap((z) => rings(z.boundary).flat());
  const pts = all.length ? [...all, ...draft] : [...FALLBACK, ...draft];
  let [minX, maxX, minY, maxY] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const [x, y] of pts) {
    minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  const span = Math.max(maxX - minX, maxY - minY, 0.01) * 1.15;
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const scale = Math.min(W - 2 * PAD, H - 2 * PAD) / span;
  const px = (lng: number) => W / 2 + (lng - cx) * scale;
  const py = (lat: number) => H / 2 - (lat - cy) * scale;
  const click = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!drawing) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    const y = ((e.clientY - r.top) / r.height) * H;
    onAdd([+(cx + (x - W / 2) / scale).toFixed(6), +(cy - (y - H / 2) / scale).toFixed(6)]);
  };
  const path = (r: Ring) => r.map(([x, y]) => `${px(x)},${py(y)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} onClick={click} className={`h-auto w-full rounded-[16px] bg-[#ECE7E2] ${drawing ? "cursor-crosshair" : ""}`} data-testid="zone-map">
      <defs>
        <pattern id="zgrid" width="68" height="68" patternUnits="userSpaceOnUse">
          <path d="M 68 0 L 0 0 0 68" fill="none" stroke="#fff" strokeWidth="7" />
        </pattern>
      </defs>
      <rect width={W} height={H} fill="url(#zgrid)" />
      {zones.map((z) =>
        rings(z.boundary).map((r, i) =>
          z.id === selected && !drawing ? (
            <g key={`${z.id}-${i}`}>
              <polygon points={path(r)} fill="var(--ms-mint-500)" fillOpacity={0.18} stroke="#111" strokeWidth={2} />
              {r.slice(0, -1).map(([x, y], k) => <circle key={k} cx={px(x)} cy={py(y)} r={6} fill="#fff" stroke="#111" strokeWidth={2} />)}
            </g>
          ) : (
            <polygon key={`${z.id}-${i}`} points={path(r)} fill="#111" fillOpacity={0.05} stroke="#52525B" strokeWidth={1.5} strokeDasharray="6 5" />
          ),
        ),
      )}
      {draft.length > 0 && (
        <g>
          <polygon points={path(draft)} fill="var(--ms-mint-500)" fillOpacity={0.22} stroke="#111" strokeWidth={2} />
          {draft.map(([x, y], k) => <circle key={k} cx={px(x)} cy={py(y)} r={6} fill="#fff" stroke="#111" strokeWidth={2} />)}
        </g>
      )}
    </svg>
  );
}

const closeRing = (r: Ring): Ring => (r.length && (r[0]![0] !== r[r.length - 1]![0] || r[0]![1] !== r[r.length - 1]![1]) ? [...r, r[0]!] : r);

function ZoneForm({ zone, draft, setDraft, onDone }: { zone?: ZoneSummary; draft: Ring; setDraft: (r: Ring) => void; onDone: () => void }) {
  const t = useTranslations();
  const { api, mock } = useApi();
  const qc = useQueryClient();
  const [v, setV] = useState({
    nameAr: zone?.nameAr ?? "",
    nameEn: zone?.nameEn ?? "",
    deliveryBaseFee: pounds(zone?.deliveryBaseFee),
    deliveryPerKm: pounds(zone?.deliveryPerKm),
    isActive: zone?.isActive ?? false,
  });
  const [geojson, setGeojson] = useState("");
  const [error, setError] = useState<string>();

  const save = useMutation({
    mutationFn: async (body: ZoneInput) => {
      if (mock) return adminMocks.saveZone(zone?.id, body);
      return zone ? unwrap(await api.PUT("/admin/zones/{zoneId}", { params: { path: { zoneId: zone.id } }, body })) : unwrap(await api.POST("/admin/zones", { body }));
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["admin", "zones"] });
      onDone();
    },
    onError: (e) => setError(e instanceof ApiError && e.status === 400 ? t("admin.zones.overlap") : t("common.error")),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const pasted = geojson.trim() ? parseBoundary(geojson) : null;
    if (geojson.trim() && !pasted) return setError(t("admin.zones.invalidJson"));
    const boundary = pasted ?? (draft.length >= 3 ? { type: "Polygon" as const, coordinates: [closeRing(draft)] } : null);
    const base = parsePounds(v.deliveryBaseFee);
    const perKm = parsePounds(v.deliveryPerKm);
    if (!boundary) return setError(t("admin.zones.needPoints"));
    if (!v.nameAr.trim() || !v.nameEn.trim() || base === null || perKm === null || base < 0 || perKm < 0) return setError(t("admin.zones.fillAll"));
    setError(undefined);
    save.mutate({ nameAr: v.nameAr.trim(), nameEn: v.nameEn.trim(), boundary: boundary as unknown as ZoneInput["boundary"], deliveryBaseFee: base, deliveryPerKm: perKm, isActive: v.isActive });
  };

  return (
    <Card className="flex flex-col gap-3">
      <CardTitle>{zone ? `${t("admin.zones.editBounds")}: ${zone.nameAr}` : t("admin.zones.drawNew")}</CardTitle>
      <p className="text-caption text-muted">{t("admin.zones.drawHint")}</p>
      <div className="flex flex-wrap items-center gap-2 text-label">
        <span role="status">{t("admin.zones.points", { n: draft.length })}</span>
        <Button size="sm" variant="outline" disabled={!draft.length} onClick={() => setDraft(draft.slice(0, -1))}>{t("admin.zones.undoPoint")}</Button>
        <Button size="sm" variant="outline" disabled={!draft.length} onClick={() => setDraft([])}>{t("admin.zones.clearPoints")}</Button>
      </div>
      <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
        <Input label={t("admin.zones.nameAr")} value={v.nameAr} onChange={(e) => setV((s) => ({ ...s, nameAr: e.target.value }))} />
        <Input label={t("admin.zones.nameEn")} dir="ltr" value={v.nameEn} onChange={(e) => setV((s) => ({ ...s, nameEn: e.target.value }))} />
        <div className="grid grid-cols-2 gap-2">
          <Input label={`${t("admin.zones.deliveryBaseFee")} (${t("common.egp")})`} inputMode="decimal" dir="ltr" value={v.deliveryBaseFee} onChange={(e) => setV((s) => ({ ...s, deliveryBaseFee: e.target.value }))} />
          <Input label={`${t("admin.zones.deliveryPerKm")} (${t("common.egp")})`} inputMode="decimal" dir="ltr" value={v.deliveryPerKm} onChange={(e) => setV((s) => ({ ...s, deliveryPerKm: e.target.value }))} />
        </div>
        <label className="flex items-center justify-between gap-2 text-body">
          {t("admin.zones.activate")}
          <Switch checked={v.isActive} onChange={(x) => setV((s) => ({ ...s, isActive: x }))} label={t("admin.zones.activate")} />
        </label>
        <details className="text-label">
          <summary className="cursor-pointer text-muted">{t("admin.zones.pasteGeojson")}</summary>
          <Textarea label={t("admin.zones.boundary")} dir="ltr" className="font-mono text-caption" rows={5} value={geojson} onChange={(e) => setGeojson(e.target.value)} />
          <p className="mt-1 text-caption text-tertiary">{t("admin.zones.boundaryHint")}</p>
        </details>
        <div className="flex items-center gap-3">
          <Button type="submit" disabled={save.isPending}>{t("common.save")}</Button>
          <Button variant="ghost" onClick={onDone}>{t("common.cancel")}</Button>
        </div>
        {error && <span role="alert" className="text-label text-danger">{error}</span>}
      </form>
    </Card>
  );
}

/** التصميم A08: الخريطة بالحدود، وبطاقات المناطق جنبها (الحالة + تعديل الحدود/الأسعار)، و«رسم منطقة جديدة». */
export function ZonesView() {
  const t = useTranslations();
  const locale = useLocale() as "ar" | "en";
  const { api, mock } = useApi();
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [selected, setSelected] = useState<string>();
  const [draft, setDraft] = useState<Ring>([]);
  const zones = useQuery({
    queryKey: ["admin", "zones", mock],
    queryFn: async (): Promise<ZoneSummary[]> => (mock ? adminMocks.zones() : (unwrap(await api.GET("/admin/zones")) as unknown as ZoneSummary[])),
  });
  const list = zones.data ?? [];
  const sel = selected ?? list[0]?.id;
  const editZone = list.find((z) => z.id === editing);
  const startEdit = (z?: ZoneSummary) => {
    setEditing(z ? z.id : "new");
    setSelected(z?.id);
    const r = rings(z?.boundary)[0] ?? [];
    setDraft(r.length > 1 ? r.slice(0, -1) : r);
  };
  const stop = () => { setEditing(null); setDraft([]); };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={t("admin.nav.zones")} actions={editing === null && <Button onClick={() => startEdit()}><Plus className="size-[18px]" aria-hidden />{t("admin.zones.drawNew")}</Button>} />
      {zones.isPending ? (
        <LoadingState label={t("common.loading")} />
      ) : zones.isError ? (
        <ErrorState title={t("common.error")} retryLabel={t("common.retry")} onRetry={() => zones.refetch()} error={zones.error} />
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
          <ZoneMap zones={list.filter((z) => editing === null || z.id !== editing)} selected={sel} draft={editing !== null ? draft : []} drawing={editing !== null} onAdd={(p) => setDraft((d) => [...d, p])} label={t("admin.zones.mapLabel")} />
          <div className="flex flex-col gap-3">
            {editing !== null && <ZoneForm key={editing} zone={editZone} draft={draft} setDraft={setDraft} onDone={stop} />}
            {list.length === 0 && editing === null && <Card><EmptyState title={t("common.empty")} /></Card>}
            {list.map((z) => (
              <Card
                key={z.id}
                className={`flex cursor-pointer flex-col gap-1.5 !p-4 ${z.id === sel ? "ring-2 ring-[#111]/80" : ""}`}
                onClick={() => setSelected(z.id)}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[16px] font-bold">{locale === "ar" ? z.nameAr : z.nameEn}</span>
                  <Badge tone={z.isActive === false ? "neutral" : "success"}>{z.isActive === false ? t("admin.zones.draft") : t("admin.zones.active")}</Badge>
                </div>
                <span className="text-caption text-muted">{z.isActive === false ? t("admin.zones.notActive") : t("admin.zones.allServices")}</span>
                <span className="text-caption text-muted">{t("admin.zones.deliveryBaseFee")}: {formatMoney(z.deliveryBaseFee ?? 0, locale)} · {t("admin.zones.deliveryPerKm")}: {formatMoney(z.deliveryPerKm ?? 0, locale)}</span>
                <span className="flex gap-3">
                  <Button variant="link" aria-label={`${t("admin.zones.editBounds")} ${z.nameAr}`} onClick={(e) => { e.stopPropagation(); startEdit(z); }}>{t("admin.zones.editBounds")}</Button>
                  <Link href="/pricing" className="text-[13px] font-bold text-link hover:underline">{t("admin.zones.prices")}</Link>
                </span>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
