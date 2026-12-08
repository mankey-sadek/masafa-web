"use client";

import { ApiError, unwrap } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, Button, Card, CardTitle, ErrorState, Input, LoadingState, useToast } from "@masafa/ui";
import { bpsToPercent, formatMoney, parsePounds, percentToBps } from "@masafa/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import { settingsMocks } from "./mock-settings";

type Value = number | string | number[];
export interface PlatformSetting {
  key: string;
  group: "FINANCE" | "DRIVERS" | "SUPPORT" | "LEGAL" | "DISPATCH" | "ORDERS" | "ACCOUNTS";
  type: "int" | "text" | "list";
  labelAr: string;
  value: Value;
  default: Value;
  editable: boolean;
  unit?: "bps" | "piasters" | "seconds" | "minutes" | "days" | "meters";
  min?: number;
  max?: number;
  hint?: string;
  owner?: string;
  updatedAt: string | null;
  updatedBy: string | null;
}
export interface SettingsResponse { settings: PlatformSetting[]; managedElsewhere: Record<string, string> }

const GROUPS: PlatformSetting["group"][] = ["FINANCE", "DRIVERS", "SUPPORT", "LEGAL", "DISPATCH", "ORDERS", "ACCOUNTS"];
const ELSEWHERE_PAGE: Record<string, string> = {
  zonesAndDeliveryFees: "/zones",
  fareRulesAndRideCancelFee: "/pricing",
  parcelRates: "/pricing",
  storeCommission: "/merchants",
  notificationTemplates: "/marketing",
};

/** القيمة كما يكتبها الأدمن: النسبة بالمئة، والمبالغ بالجنيه. */
function toInput(s: PlatformSetting): string {
  if (typeof s.value !== "number") return String(s.value ?? "");
  if (s.unit === "bps") return String(bpsToPercent(s.value));
  if (s.unit === "piasters") return String(s.value / 100);
  return String(s.value);
}
function fromInput(s: PlatformSetting, raw: string): number | string | null {
  if (s.type === "text") return raw.trim();
  const v = raw.trim().replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
  if (s.unit === "piasters") return parsePounds(v);
  const n = Number(v);
  if (!Number.isFinite(n) || v === "") return null;
  return s.unit === "bps" ? percentToBps(n) : Math.round(n);
}

function useFormat() {
  const t = useTranslations("admin.settings");
  const locale = useLocale() as "ar" | "en";
  const nf = new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-EG");
  const one = (n: number, unit?: PlatformSetting["unit"]) => {
    if (unit === "bps") return `${nf.format(bpsToPercent(n))}٪`;
    if (unit === "piasters") return formatMoney(n, locale);
    if (unit) return t(`unit.${unit}`, { n: nf.format(n) });
    return nf.format(n);
  };
  return (v: Value, unit?: PlatformSetting["unit"]) =>
    Array.isArray(v) ? v.map((x) => one(x, unit)).join(" ← ") : typeof v === "number" ? one(v, unit) : v || "—";
}

function SettingRow({ s, canEdit }: { s: PlatformSetting; canEdit: boolean }) {
  const t = useTranslations("admin.settings");
  const c = useTranslations("common");
  const fmt = useFormat();
  const { api, mock } = useApi();
  const qc = useQueryClient();
  const toast = useToast();
  const [raw, setRaw] = useState(() => toInput(s));
  const [error, setError] = useState<string>();
  const put = useMutation({
    mutationFn: async ({ value }: { value: number | string; undo?: boolean }) =>
      mock ? settingsMocks.put(s.key, value) : (unwrap(await api.PUT("/admin/settings/{key}", { params: { path: { key: s.key } }, body: { value } })) as unknown as PlatformSetting),
    onSuccess: (next, v) => {
      setError(undefined);
      setRaw(toInput(next));
      void qc.invalidateQueries({ queryKey: ["admin", "settings"] });
      const prev = s.value;
      if (!v.undo && (typeof prev === "number" || typeof prev === "string"))
        toast({ message: t("saved", { label: s.labelAr }), onUndo: () => put.mutate({ value: prev, undo: true }) });
    },
    onError: (e) => {
      const code = e instanceof ApiError || (e as { code?: string }).code ? (e as { code?: string }).code : undefined;
      setError(code === "INVALID_SETTING_VALUE" ? t("invalid") : code === "SETTING_NOT_EDITABLE" ? t("notEditable") : c("error"));
    },
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const value = fromInput(s, raw);
    if (value === null) return setError(t("invalid"));
    if (typeof value === "number" && ((s.min !== undefined && value < s.min) || (s.max !== undefined && value > s.max))) return setError(t("range", { min: fmt(s.min ?? 0, s.unit), max: s.max !== undefined ? fmt(s.max, s.unit) : "∞" }));
    if (value === s.value) return;
    put.mutate({ value });
  };
  const suffix = s.unit === "bps" ? "٪" : s.unit === "piasters" ? t("pounds") : undefined;

  return (
    <li className="flex flex-col gap-2 border-b border-border py-3 last:border-0">
      {s.editable && canEdit ? (
        <form className="flex flex-wrap items-end gap-2" onSubmit={submit} aria-label={s.labelAr}>
          <div className="min-w-56 flex-1">
            <Input
              label={suffix ? `${s.labelAr} (${suffix})` : s.labelAr}
              dir={s.type === "text" ? "ltr" : undefined}
              inputMode={s.type === "int" ? "decimal" : undefined}
              value={raw}
              error={error}
              onChange={(e) => setRaw(e.target.value)}
            />
          </div>
          <Button type="submit" size="sm" disabled={put.isPending || fromInput(s, raw) === s.value}>{c("save")}</Button>
        </form>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold">{s.labelAr}</span>
          <span className="flex items-center gap-2">
            <span className="tabular-nums" dir={s.type === "text" ? "ltr" : undefined}>{fmt(s.value, s.unit)}</span>
            {!s.editable && <Badge tone="neutral">{t("fixed")}</Badge>}
          </span>
        </div>
      )}
      {(s.hint || (s.editable && s.value !== s.default)) && (
        <p className="text-caption text-muted">
          {s.hint}
          {s.editable && s.value !== s.default && ` ${t("default", { value: fmt(s.default, s.unit) })}`}
        </p>
      )}
    </li>
  );
}

/** الإعدادات: إعدادات المنصة من payments (/admin/settings)، القابلة للتعديل للأدمن فقط، والثابتة للعرض. */
export function SettingsView({ role, env = "live" }: { role: string; env?: "dev" | "staging" | "live" }) {
  const t = useTranslations();
  const locale = useLocale();
  const pathname = usePathname();
  const { api, mock } = useApi();
  const q = useQuery({
    queryKey: ["admin", "settings", mock],
    queryFn: async (): Promise<SettingsResponse> => (mock ? settingsMocks.list() : (unwrap(await api.GET("/admin/settings")) as unknown as SettingsResponse)),
  });
  const canEdit = role === "ADMIN";

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-h1 font-bold">{t("admin.nav.settings")}</h1>
      {!canEdit && <p className="text-label text-muted">{t("admin.settings.readOnly")}</p>}
      {q.isPending ? (
        <Card><LoadingState rows={6} columns={2} /></Card>
      ) : q.isError ? (
        <Card><ErrorState onRetry={() => q.refetch()} error={q.error} /></Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {GROUPS.map((g) => {
            const items = q.data.settings.filter((s) => s.group === g);
            if (!items.length) return null;
            return (
              <Card key={g} className="flex flex-col gap-1" role="region" aria-label={t(`admin.settings.group.${g}`)}>
                <CardTitle>{t(`admin.settings.group.${g}`)}</CardTitle>
                <ul>{items.map((s) => <SettingRow key={s.key} s={s} canEdit={canEdit} />)}</ul>
              </Card>
            );
          })}
        </div>
      )}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="flex flex-col gap-3">
          <CardTitle>{t("admin.settings.elsewhere")}</CardTitle>
          <ul className="flex flex-col gap-1">
            {Object.keys(q.data?.managedElsewhere ?? { zonesAndDeliveryFees: "", fareRulesAndRideCancelFee: "", parcelRates: "", storeCommission: "", notificationTemplates: "" }).map((k) => (
              <li key={k}>
                <Link href={ELSEWHERE_PAGE[k] ?? "/"} className="flex flex-col rounded-[12px] p-2 hover:bg-white/60">
                  <span className="font-semibold text-link">{t(`admin.settings.managed.${k}`)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
        <Card className="flex flex-col gap-3">
          <CardTitle>{t("admin.settings.account")}</CardTitle>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-body">
            <dt className="text-muted">{t("admin.settings.role")}</dt>
            <dd><Badge tone="neutral">{role === "ADMIN" || role === "SUPPORT" ? t(`admin.team.roles.${role}`) : role || "—"}</Badge></dd>
            <dt className="text-muted">{t("admin.settings.language")}</dt>
            <dd className="flex gap-3">
              <Link href={pathname} locale="ar" aria-current={locale === "ar" ? "true" : undefined} className="font-semibold text-link aria-[current=true]:text-text">العربية</Link>
              <Link href={pathname} locale="en" aria-current={locale === "en" ? "true" : undefined} className="font-semibold text-link aria-[current=true]:text-text">English</Link>
            </dd>
            <dt className="text-muted">{t("admin.settings.environment")}</dt>
            <dd>
              {mock ? (
                <Badge tone="warning">{t("common.mockMode")}</Badge>
              ) : env === "dev" ? (
                <Badge tone="info">{t("admin.settings.envDev")}</Badge>
              ) : env === "staging" ? (
                <Badge tone="info">{t("admin.settings.envStaging")}</Badge>
              ) : (
                <Badge tone="success">{t("admin.settings.live")}</Badge>
              )}
            </dd>
          </dl>
        </Card>
      </section>
    </div>
  );
}
