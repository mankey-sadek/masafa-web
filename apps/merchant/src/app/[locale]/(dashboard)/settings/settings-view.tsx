"use client";

import { unwrap } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Button, Card, CardTitle, PageHeader, Segmented, Select, Switch, useToast } from "@masafa/ui";
import { Bell, Check, Printer } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useEffect, useState, type ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { useMerchantPrefs, type AlertSound, type MerchantPrefs } from "@/lib/merchant-prefs";
import { useNewOrderAlert } from "@/lib/use-new-order-alert";

type Tab = "alerts" | "bank" | "security" | "printer";
type Bank = { bankName?: string; accountName?: string; iban?: string };

const MOCK_BANK: Bank = { bankName: "البنك الأهلي المصري", accountName: "مطعم الشيف", iban: "EG380019000500000000263180002" };

/** IBAN مخفي ما عدا أول حرفين وآخر ٤ أرقام، مثل التصميم: EG•• •••• •••• 7781 */
export const maskIban = (v: string) => (v.length > 6 ? `${v.slice(0, 2)}•• •••• •••• ${v.slice(-4)}` : v);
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
  const alert = useNewOrderAlert();
  const { prefs, save } = useMerchantPrefs();
  const [draft, setDraft] = useState<MerchantPrefs>(prefs);
  const [tab, setTab] = useState<Tab>("alerts");
  useEffect(() => setDraft(prefs), [prefs]);
  const dirty = JSON.stringify(draft) !== JSON.stringify(prefs);
  const set = <K extends keyof MerchantPrefs>(k: K, v: MerchantPrefs[K]) => setDraft((d) => ({ ...d, [k]: v }));

  const me = useQuery({
    queryKey: ["auth", "me", mock],
    queryFn: async () => (mock ? { phone: "+201099000010" } : (unwrap(await api.GET("/auth/me")) as { phone?: string })),
  });
  const bank = useQuery({
    queryKey: ["merchant", "payout-dest", storeId, mock],
    enabled: isOwner && !!storeId,
    queryFn: async (): Promise<Bank | null> => {
      if (mock) return MOCK_BANK;
      const page = unwrap(await api.GET("/payouts/me", { params: { query: { storeId } } })) as unknown as { items: { method: string; destination: Bank }[] };
      return page.items.find((p) => p.method === "BANK")?.destination ?? null;
    },
  });

  const go = (v: Tab) => {
    setTab(v);
    document.getElementById(`settings-${v}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const submit = () => {
    const before = prefs;
    save(draft);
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

  const b = bank.data;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("title")} actions={<Button onClick={submit} disabled={!dirty}>{t("saveAll")}</Button>} />
      <Segmented label={t("title")} value={tab} onChange={go} className="w-fit" options={(["alerts", "bank", "security", "printer"] as const).map((v) => ({ value: v, label: t(`tabs.${v}`) }))} />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card id="settings-alerts" className="flex scroll-mt-24 flex-col gap-1">
          <CardTitle>{t("alerts.title")}</CardTitle>
          <Row label={t("alerts.repeat")}><Switch label={t("alerts.repeat")} checked={draft.repeat} onChange={(v) => set("repeat", v)} /></Row>
          <Row label={t("alerts.browser")}><Switch label={t("alerts.browser")} checked={draft.browser} onChange={(v) => set("browser", v)} /></Row>
          <Row label={t("alerts.sms")} hint={t("alerts.smsSoon")}><Switch label={t("alerts.sms")} checked={false} disabled onChange={() => undefined} /></Row>
          <Row label={t("alerts.outOfStock")}><Switch label={t("alerts.outOfStock")} checked={draft.outOfStock} onChange={(v) => set("outOfStock", v)} /></Row>
          <div className="mt-2 flex flex-col gap-3">
            <Select label={t("alerts.sound")} value={draft.sound} onChange={(e) => set("sound", e.target.value as AlertSound)}>
              {(["bell", "chime", "beep"] as const).map((s) => <option key={s} value={s}>{t(`sounds.${s}`)}</option>)}
            </Select>
            <Button variant="outline" onClick={testSound}><Bell aria-hidden size={16} strokeWidth={1.8} />{t("alerts.test")}</Button>
          </div>
        </Card>

        <Card id="settings-bank" className="flex scroll-mt-24 flex-col gap-3">
          <CardTitle>{t("bank.title")}</CardTitle>
          {!isOwner ? (
            <p className="text-label text-muted">{t("bank.ownerOnly")}</p>
          ) : (
            <>
              <ReadField label={t("bank.bankName")} value={bank.isPending ? "…" : b?.bankName} />
              <ReadField label={t("bank.accountName")} value={bank.isPending ? "…" : b?.accountName} />
              <ReadField label="IBAN" value={bank.isPending ? "…" : b?.iban && maskIban(b.iban)} ltr />
              <p className="text-caption text-muted">
                {b ? t("bank.note") : t("bank.empty")} <Link href="/statement" className="text-[var(--ms-mint-700)] underline">{t("bank.statement")}</Link>
              </p>
            </>
          )}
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

function ReadField({ label, value, ltr }: { label: string; value?: string | null; ltr?: boolean }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-label font-semibold text-muted">{label}</span>
      <div dir={ltr ? "ltr" : undefined} className={`flex min-h-input items-center rounded-[12px] bg-white/75 px-3 text-body-lg ${ltr ? "justify-end" : ""}`}>{value || "—"}</div>
    </div>
  );
}
