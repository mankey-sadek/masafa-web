"use client";

import { unwrap } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Button, Card, CardTitle, PageHeader, Segmented, Select, Switch, useToast } from "@masafa/ui";
import { Bell, Check, Printer } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useEffect, useState, type ReactNode } from "react";
import { useMerchantPrefs, type AlertSound, type MerchantPrefs } from "@/lib/merchant-prefs";
import { useNewOrderAlert } from "@/lib/use-new-order-alert";
import { BankAccount, ReadField } from "./bank-account";

type Tab = "alerts" | "bank" | "security" | "printer";
type StoreAlerts = { unacceptedSms: boolean; lowStockAlert: boolean; lowStockSupported: boolean };
let mockAlerts: StoreAlerts = { unacceptedSms: false, lowStockAlert: true, lowStockSupported: false };

/** رقم الهاتف مخفي الوسط: +20 10 xxxx 0010 */
export const maskPhone = (v: string) => {
  const d = v.replace(/\D/g, "").replace(/^20/, "").replace(/^0/, "");
  return d.length >= 8 ? `+20 ${d.slice(0, 2)} xxxx ${d.slice(-4)}` : v;
};

/** التصميم M09: إعدادات التاجر (التنبيهات، الحساب البنكي، الأمان، الطابعة). */
export function SettingsView({ storeId, isOwner }: { storeId?: string; isOwner: boolean }) {
  const t = useTranslations("merchant.settings");
  const { api, mock } = useApi();
  const toast = useToast();
  const qc = useQueryClient();
  const alert = useNewOrderAlert();
  const { prefs, save } = useMerchantPrefs();
  const [draft, setDraft] = useState<MerchantPrefs>(prefs);
  const [tab, setTab] = useState<Tab>("alerts");
  useEffect(() => setDraft(prefs), [prefs]);
  const localDirty = JSON.stringify(draft) !== JSON.stringify(prefs);
  const set = <K extends keyof MerchantPrefs>(k: K, v: MerchantPrefs[K]) => setDraft((d) => ({ ...d, [k]: v }));

  const me = useQuery({
    queryKey: ["auth", "me", mock],
    queryFn: async () => (mock ? { phone: "+201099000010" } : (unwrap(await api.GET("/auth/me")) as { phone?: string })),
  });
  const alertsKey = ["merchant", "alert-settings", storeId, mock];
  const server = useQuery({
    queryKey: alertsKey,
    enabled: !!storeId,
    queryFn: async (): Promise<StoreAlerts> =>
      mock ? mockAlerts : (unwrap(await api.GET("/merchant/notification-settings", { params: { query: { storeId: storeId! } } })) as unknown as StoreAlerts),
  });
  const [srv, setSrv] = useState<Pick<StoreAlerts, "unacceptedSms" | "lowStockAlert"> | null>(null);
  useEffect(() => { if (server.data) setSrv({ unacceptedSms: server.data.unacceptedSms, lowStockAlert: server.data.lowStockAlert }); }, [server.data]);
  const srvDirty = !!srv && !!server.data && (srv.unacceptedSms !== server.data.unacceptedSms || srv.lowStockAlert !== server.data.lowStockAlert);
  const putAlerts = useMutation({
    mutationFn: async (v: Pick<StoreAlerts, "unacceptedSms" | "lowStockAlert">): Promise<StoreAlerts> => {
      if (mock) return (mockAlerts = { ...mockAlerts, ...v });
      return unwrap(await api.PUT("/merchant/notification-settings", { body: { storeId: storeId!, ...v } })) as unknown as StoreAlerts;
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: alertsKey }),
    onError: () => toast({ message: t("serverFailed") }),
  });

  const go = (v: Tab) => {
    setTab(v);
    document.getElementById(`settings-${v}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const dirty = localDirty || srvDirty;
  const submit = () => {
    const before = prefs;
    save(draft);
    if (srvDirty && srv) putAlerts.mutate(srv);
    if (draft.browser && typeof Notification !== "undefined" && Notification.permission === "default") void Notification.requestPermission();
    toast({ message: t("saved"), onUndo: () => save(before) });
  };
  const testSound = async () => {
    await alert.unlock();
    alert.play(draft.sound);
  };
  const testPrint = () => {
    const w = window.open("", "_blank", "width=380,height=400");
    if (!w) return;
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Test</title></head><body style="font:14px system-ui;width:72mm;margin:0 auto;text-align:center"><h2>${t("testPrintTitle")}</h2><p>${new Date().toLocaleString()}</p><script>window.onload=()=>{window.print();setTimeout(()=>window.close(),300)}</script></body></html>`);
    w.document.close();
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("title")} actions={<Button onClick={submit} disabled={!dirty}>{t("saveAll")}</Button>} />
      <Segmented label={t("title")} value={tab} onChange={go} className="w-fit" options={(["alerts", "bank", "security", "printer"] as const).map((v) => ({ value: v, label: t(`tabs.${v}`) }))} />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card id="settings-alerts" className="flex scroll-mt-24 flex-col gap-1">
          <CardTitle>{t("alerts.title")}</CardTitle>
          <Row label={t("alerts.repeat")}><Switch label={t("alerts.repeat")} checked={draft.repeat} onChange={(v) => set("repeat", v)} /></Row>
          <Row label={t("alerts.browser")}><Switch label={t("alerts.browser")} checked={draft.browser} onChange={(v) => set("browser", v)} /></Row>
          <Row label={t("alerts.sms")} hint={!isOwner ? t("ownerOnly") : undefined}>
            <Switch label={t("alerts.sms")} checked={srv?.unacceptedSms ?? false} disabled={!isOwner || !srv} onChange={(v) => setSrv((x) => x && { ...x, unacceptedSms: v })} />
          </Row>
          <Row label={t("alerts.outOfStock")} hint={server.data && !server.data.lowStockSupported ? t("alerts.lowStockSoon") : !isOwner ? t("ownerOnly") : undefined}>
            <Switch label={t("alerts.outOfStock")} checked={srv?.lowStockAlert ?? false} disabled={!isOwner || !srv || !server.data?.lowStockSupported} onChange={(v) => setSrv((x) => x && { ...x, lowStockAlert: v })} />
          </Row>
          <div className="mt-2 flex flex-col gap-3">
            <Select label={t("alerts.sound")} value={draft.sound} onChange={(e) => set("sound", e.target.value as AlertSound)}>
              {(["bell", "chime", "beep"] as const).map((s) => <option key={s} value={s}>{t(`sounds.${s}`)}</option>)}
            </Select>
            <Button variant="outline" onClick={testSound}><Bell aria-hidden size={16} strokeWidth={1.8} />{t("alerts.test")}</Button>
          </div>
        </Card>

        <Card id="settings-bank" className="flex scroll-mt-24 flex-col gap-3">
          <CardTitle>{t("bank.title")}</CardTitle>
          {!isOwner || !storeId ? <p className="text-label text-muted">{t("bank.ownerOnly")}</p> : <BankAccount storeId={storeId} />}
        </Card>

        <Card id="settings-security" className="flex scroll-mt-24 flex-col gap-3">
          <CardTitle>{t("security.title")}</CardTitle>
          <ReadField label={t("security.phone")} value={me.data?.phone ? maskPhone(me.data.phone) : me.isPending ? "…" : undefined} ltr />
          <Row label={t("security.otp")} hint={t("security.otpHint")}><Switch label={t("security.otp")} checked disabled onChange={() => undefined} /></Row>
        </Card>

        <Card id="settings-printer" className="flex scroll-mt-24 flex-col gap-3">
          <CardTitle>{t("printer.title")}</CardTitle>
          <div className="flex items-center justify-between gap-3 rounded-[14px] bg-[var(--ms-mint-50)] p-3">
            <span className="flex items-center gap-2 text-label"><Check aria-hidden size={18} className="text-[var(--ms-mint-700)]" />{t("printer.status")}</span>
            <Button variant="outline" size="sm" onClick={testPrint}><Printer aria-hidden size={16} strokeWidth={1.8} />{t("printer.test")}</Button>
          </div>
          <Row label={t("printer.auto")}><Switch label={t("printer.auto")} checked={draft.autoPrint} onChange={(v) => set("autoPrint", v)} /></Row>
        </Card>
      </div>
    </div>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <div className="flex flex-col">
        <span className="text-body">{label}</span>
        {hint && <span className="text-caption text-muted">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

