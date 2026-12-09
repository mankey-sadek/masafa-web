"use client";

import { ApiError, unwrap, type ZoneInput, type ZoneSummary } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, Button, Card, CardTitle, EmptyState, ErrorState, Input, LoadingState, Textarea } from "@masafa/ui";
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

function ZoneForm({ zone, onDone }: { zone?: ZoneSummary; onDone: () => void }) {
  const t = useTranslations();
  const { api, mock } = useApi();
  const qc = useQueryClient();
  const [v, setV] = useState({
    nameAr: zone?.nameAr ?? "",
    nameEn: zone?.nameEn ?? "",
    deliveryBaseFee: pounds(zone?.deliveryBaseFee),
    deliveryPerKm: pounds(zone?.deliveryPerKm),
    boundary: zone?.boundary ? JSON.stringify(zone.boundary) : "",
    isActive: zone?.isActive ?? true,
  });
  const [error, setError] = useState<string>();

  const save = useMutation({
    mutationFn: async (body: ZoneInput) => {
      if (mock) return body;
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
    const boundary = parseBoundary(v.boundary);
    const base = parsePounds(v.deliveryBaseFee);
    const perKm = parsePounds(v.deliveryPerKm);
    if (!boundary) return setError(t("admin.zones.invalidJson"));
    if (!v.nameAr.trim() || !v.nameEn.trim() || base === null || perKm === null || base < 0 || perKm < 0) return setError(t("common.error"));
    setError(undefined);
    save.mutate({ nameAr: v.nameAr.trim(), nameEn: v.nameEn.trim(), boundary: boundary as unknown as ZoneInput["boundary"], deliveryBaseFee: base, deliveryPerKm: perKm, isActive: v.isActive });
  };

  return (
    <form onSubmit={submit} className="grid grid-cols-1 gap-3 md:grid-cols-2" noValidate>
      <Input label={t("admin.zones.nameAr")} value={v.nameAr} onChange={(e) => setV((s) => ({ ...s, nameAr: e.target.value }))} />
      <Input label={t("admin.zones.nameEn")} dir="ltr" value={v.nameEn} onChange={(e) => setV((s) => ({ ...s, nameEn: e.target.value }))} />
      <Input label={`${t("admin.zones.deliveryBaseFee")} (${t("common.egp")})`} inputMode="decimal" dir="ltr" value={v.deliveryBaseFee} onChange={(e) => setV((s) => ({ ...s, deliveryBaseFee: e.target.value }))} />
      <Input label={`${t("admin.zones.deliveryPerKm")} (${t("common.egp")})`} inputMode="decimal" dir="ltr" value={v.deliveryPerKm} onChange={(e) => setV((s) => ({ ...s, deliveryPerKm: e.target.value }))} />
      <div className="md:col-span-2">
        <Textarea label={t("admin.zones.boundary")} dir="ltr" className="font-mono text-caption" rows={6} value={v.boundary} onChange={(e) => setV((s) => ({ ...s, boundary: e.target.value }))} />
        <p className="mt-1 text-caption text-tertiary">{t("admin.zones.boundaryHint")}</p>
      </div>
      <label className="flex min-h-touch items-center gap-2 text-body">
        <input type="checkbox" className="size-5 accent-[var(--ms-brand)]" checked={v.isActive} onChange={(e) => setV((s) => ({ ...s, isActive: e.target.checked }))} />
        {t("common.active")}
      </label>
      <div className="flex items-center gap-3 md:col-span-2">
        <Button type="submit" disabled={save.isPending}>{t("common.save")}</Button>
        <Button variant="ghost" onClick={onDone}>{t("common.cancel")}</Button>
        {error && <span role="alert" className="text-label text-danger">{error}</span>}
      </div>
    </form>
  );
}

export function ZonesView() {
  const t = useTranslations();
  const locale = useLocale() as "ar" | "en";
  const { api, mock } = useApi();
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const zones = useQuery({
    queryKey: ["admin", "zones", mock],
    queryFn: async (): Promise<ZoneSummary[]> => (mock ? adminMocks.zones() : (unwrap(await api.GET("/admin/zones")) as unknown as ZoneSummary[])),
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-h1 font-bold">{t("admin.nav.zones")}</h1>
        {editing !== "new" && <Button variant="primary" onClick={() => setEditing("new")}>{t("admin.zones.newZone")}</Button>}
      </div>
      {editing === "new" && (
        <Card className="flex flex-col gap-3">
          <CardTitle>{t("admin.zones.newZone")}</CardTitle>
          <ZoneForm onDone={() => setEditing(null)} />
        </Card>
      )}
      {zones.isPending ? (
        <LoadingState label={t("common.loading")} />
      ) : zones.isError ? (
        <ErrorState title={t("common.error")} retryLabel={t("common.retry")} onRetry={() => zones.refetch()} error={zones.error} />
      ) : zones.data.length === 0 ? (
        <Card><EmptyState title={t("common.empty")} /></Card>
      ) : (
        <div className="flex flex-col gap-3">
          {zones.data.map((z) => (
            <Card key={z.id} className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold">{locale === "ar" ? z.nameAr : z.nameEn}</span>
                <div className="flex items-center gap-2">
                  <Badge tone={z.isActive === false ? "neutral" : "success"}>{z.isActive === false ? t("common.inactive") : t("common.active")}</Badge>
                  <Button size="sm" variant="ghost" onClick={() => setEditing(editing === z.id ? null : z.id)}>{t("common.edit")}</Button>
                </div>
              </div>
              <p className="text-body text-muted">
                {t("admin.zones.deliveryBaseFee")}: {formatMoney(z.deliveryBaseFee ?? 0, locale)} · {t("admin.zones.deliveryPerKm")}: {formatMoney(z.deliveryPerKm ?? 0, locale)}
              </p>
              {editing === z.id && <ZoneForm zone={z} onDone={() => setEditing(null)} />}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
