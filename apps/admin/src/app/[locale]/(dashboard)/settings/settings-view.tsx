"use client";

import { ApiError, unwrap } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, Button, Card, CardTitle, ErrorState, Input, LoadingState, PageHeader, Segmented, useToast } from "@masafa/ui";
import { CreditCard } from "lucide-react";
import { bpsToPercent, formatMoney, parsePounds, percentToBps } from "@masafa/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Link } from "@/i18n/navigation";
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
  unit?: "bps" | "piasters" | "seconds" | "minutes" | "days" | "meters" | "drivers";
  min?: number;
  max?: number;
  hint?: string;
  owner?: string;
  updatedAt: string | null;
  updatedBy: string | null;
}
export interface SettingsResponse { settings: PlatformSetting[]; managedElsewhere: Record<string, string> }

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

type Tab = "general" | "payments" | "notifications" | "orders";
/** أين يظهر كل إعداد حسب تصميم A15. */
function tabOf(x: PlatformSetting): Tab {
  if (x.group === "SUPPORT" || x.group === "LEGAL" || x.group === "DRIVERS" || x.key === "PAYOUT_MIN_AMOUNT") return "general";
  if (x.group === "FINANCE") return "payments";
  return "orders";
}

function Field({ s, raw, error, canEdit, onChange }: { s: PlatformSetting; raw: string; error?: string; canEdit: boolean; onChange: (v: string) => void }) {
  const t = useTranslations("admin.settings");
  const fmt = useFormat();
  const suffix = s.unit === "bps" ? "٪" : s.unit === "piasters" ? t("pounds") : undefined;
  const hint = [s.hint, s.editable && s.value !== s.default && s.default !== "" ? t("default", { value: fmt(s.default, s.unit) }) : ""].filter(Boolean).join(" ");
  if (!s.editable || !canEdit)
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 py-1.5">
        <span className="text-body">{s.labelAr}</span>
        <span className="flex items-center gap-2">
          <span className="tabular-nums font-semibold" dir={s.type === "text" ? "ltr" : undefined}>{fmt(s.value, s.unit)}</span>
          {!s.editable && <Badge tone="neutral">{t("fixed")}</Badge>}
        </span>
      </div>
    );
  return (
    <div className="flex flex-col gap-1">
      <Input
        label={suffix ? `${s.labelAr} (${suffix})` : s.labelAr}
        dir={s.type === "text" ? "ltr" : undefined}
        inputMode={s.type === "int" ? "decimal" : undefined}
        value={raw}
        placeholder={t("notSet")}
        error={error}
        onChange={(e) => onChange(e.target.value)}
      />
      {hint && <p className="text-caption text-muted">{hint}</p>}
    </div>
  );
}

/** الإعدادات (التصميم A15): تبويبات عام / الدفع / الإشعارات / الطلبات، وزر «حفظ التغييرات» واحد يحفظ كل اللي اتعدّل. */
export function SettingsView({ role }: { role: string }) {
  const t = useTranslations();
  const st = useTranslations("admin.settings");
  const c = useTranslations("common");
  const fmt = useFormat();
  const { api, mock } = useApi();
  const qc = useQueryClient();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>("general");
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const q = useQuery({
    queryKey: ["admin", "settings", mock],
    queryFn: async (): Promise<SettingsResponse> => (mock ? settingsMocks.list() : (unwrap(await api.GET("/admin/settings")) as unknown as SettingsResponse)),
  });
  const canEdit = role === "ADMIN";
  const all = q.data?.settings ?? [];
  const rawOf = (x: PlatformSetting) => draft[x.key] ?? toInput(x);
  const dirty = all.filter((x) => x.editable && draft[x.key] !== undefined && fromInput(x, draft[x.key]!) !== x.value);

  const putOne = async (key: string, value: number | string) =>
    mock ? settingsMocks.put(key, value) : (unwrap(await api.PUT("/admin/settings/{key}", { params: { path: { key } }, body: { value } })) as unknown as PlatformSetting);
  const save = useMutation({
    mutationFn: async (changes: { s: PlatformSetting; value: number | string }[]) => {
      const failed: Record<string, string> = {};
      const done: PlatformSetting[] = [];
      for (const { s, value } of changes) {
        try {
          done.push(await putOne(s.key, value));
        } catch (e) {
          const code = e instanceof ApiError || (e as { code?: string }).code ? (e as { code?: string }).code : undefined;
          failed[s.key] = code === "INVALID_SETTING_VALUE" ? st("invalid") : code === "SETTING_NOT_EDITABLE" ? st("notEditable") : c("error");
        }
      }
      return { done, failed };
    },
    onSuccess: ({ done, failed }, changes) => {
      setErrors(failed);
      setDraft((d) => Object.fromEntries(Object.entries(d).filter(([k]) => failed[k])));
      void qc.invalidateQueries({ queryKey: ["admin", "settings"] });
      if (!done.length) return;
      const prev = changes.filter((x) => done.some((d) => d.key === x.s.key)).map((x) => x.s);
      toast({
        message: done.length === 1 ? st("saved", { label: prev[0]!.labelAr }) : st("savedMany", { n: done.length }),
        onUndo: async () => {
          for (const p of prev) if (typeof p.value === "number" || typeof p.value === "string") await putOne(p.key, p.value).catch(() => undefined);
          void qc.invalidateQueries({ queryKey: ["admin", "settings"] });
        },
      });
    },
  });
  const submit = () => {
    const errs: Record<string, string> = {};
    const changes: { s: PlatformSetting; value: number | string }[] = [];
    for (const s of dirty) {
      const value = fromInput(s, draft[s.key]!);
      if (value === null) errs[s.key] = st("invalid");
      else if (typeof value === "number" && ((s.min !== undefined && value < s.min) || (s.max !== undefined && value > s.max)))
        errs[s.key] = st("range", { min: fmt(s.min ?? 0, s.unit), max: s.max !== undefined ? fmt(s.max, s.unit) : "∞" });
      else changes.push({ s, value });
    }
    setErrors(errs);
    if (Object.keys(errs).length) {
      const first = all.find((x) => errs[x.key]);
      if (first) setTab(tabOf(first));
      return;
    }
    if (changes.length) save.mutate(changes);
  };
  const field = (x: PlatformSetting) => (
    <Field key={x.key} s={x} raw={rawOf(x)} error={errors[x.key]} canEdit={canEdit} onChange={(v) => setDraft((d) => ({ ...d, [x.key]: v }))} />
  );
  const card = (title: string, items: PlatformSetting[], cols = 1) =>
    items.length ? (
      <Card className="flex flex-col gap-3" role="region" aria-label={title}>
        <CardTitle>{title}</CardTitle>
        <div className={cols === 2 ? "grid grid-cols-1 gap-3 sm:grid-cols-2" : "flex flex-col gap-3"}>{items.map(field)}</div>
      </Card>
    ) : null;
  const of = (pred: (x: PlatformSetting) => boolean) => all.filter(pred);
  const elsewhere = Object.keys(q.data?.managedElsewhere ?? {});
  const links = (keys: string[]) => (
    <ul className="flex flex-col gap-1">
      {keys.map((k) => (
        <li key={k}>
          <Link href={ELSEWHERE_PAGE[k] ?? "/"} className="flex items-center justify-between rounded-md p-2 hover:bg-white/60">
            <span className="font-semibold text-link">{st(`managed.${k}`)}</span>
            <span aria-hidden className="text-muted rtl:rotate-180">›</span>
          </Link>
        </li>
      ))}
    </ul>
  );
  const gateway = (
    <Card className="flex flex-wrap items-center gap-3">
      <span className="grid size-10 place-items-center rounded-md bg-[#FEF3C7] text-[#B45309]"><CreditCard className="size-5" aria-hidden /></span>
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="font-bold">{st("gateway")}</span>
        <span className="text-caption text-muted">{st("gatewayHint")}</span>
      </div>
    </Card>
  );

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={t("admin.nav.settings")}
        subtitle={canEdit ? undefined : st("readOnly")}
        actions={canEdit ? <Button onClick={submit} disabled={!dirty.length || save.isPending}>{st("saveAll")}</Button> : undefined}
      />
      <Segmented
        label={t("admin.nav.settings")}
        value={tab}
        onChange={setTab}
        className="w-fit"
        options={(["general", "payments", "notifications", "orders"] as const).map((v) => ({ value: v, label: st(`tabs.${v}`) }))}
      />
      {q.isPending ? (
        <Card><LoadingState rows={6} columns={2} /></Card>
      ) : q.isError ? (
        <Card><ErrorState onRetry={() => q.refetch()} error={q.error} /></Card>
      ) : tab === "general" ? (
        <>
          <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
            {card(st("platform"), of((x) => x.group === "SUPPORT" || x.group === "LEGAL"))}
            {card(st("operations"), of((x) => x.group === "DRIVERS" || x.key === "PAYOUT_MIN_AMOUNT"), 2)}
          </div>
          {gateway}
        </>
      ) : tab === "payments" ? (
        <>
          <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
            {card(st("group.FINANCE"), of((x) => tabOf(x) === "payments"))}
            <Card className="flex flex-col gap-3">
              <CardTitle>{st("elsewhere")}</CardTitle>
              {links(elsewhere.filter((k) => k !== "notificationTemplates"))}
            </Card>
          </div>
          {gateway}
        </>
      ) : tab === "notifications" ? (
        <Card className="flex max-w-2xl flex-col gap-3">
          <CardTitle>{st("tabs.notifications")}</CardTitle>
          <p className="text-caption text-muted">{st("notificationsHint")}</p>
          {links(elsewhere.filter((k) => k === "notificationTemplates"))}
        </Card>
      ) : (
        <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
          {(["DISPATCH", "ORDERS", "ACCOUNTS"] as const).map((g) => <div key={g} className="contents">{card(st(`group.${g}`), of((x) => x.group === g))}</div>)}
          <Card className="flex flex-col gap-3">
            <CardTitle>{st("elsewhere")}</CardTitle>
            {links(elsewhere)}
          </Card>
        </div>
      )}
    </div>
  );
}
