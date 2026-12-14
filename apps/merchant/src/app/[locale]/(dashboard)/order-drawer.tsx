"use client";

import { itemOptionsText, type OrderView, type RejectReason } from "@masafa/api";
import { Badge, Button } from "@masafa/ui";
import { formatMoney, orderRef, fmtDate } from "@masafa/utils";
import { Clock, MessageSquare, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

const PREP = [10, 15, 20, 30] as const;
const REASONS: RejectReason[] = ["TOO_BUSY", "OUT_OF_STOCK", "CLOSED", "OTHER"];

/** إيصال بسيط للطابعة الحرارية (80mm) في نافذة منفصلة. */
export function printReceipt(o: OrderView, storeName: string, locale: "ar" | "en") {
  const w = window.open("", "_blank", "width=380,height=600");
  if (!w) return;
  const money = (v: number) => formatMoney(v, locale);
  const rows = o.items.filter((i) => !i.removed).map((i) => `<tr><td>${i.quantity}×</td><td>${escape(locale === "en" && i.nameEn ? i.nameEn : i.name)}${itemOptionsText(i, locale) ? `<div class="n">+ ${escape(itemOptionsText(i, locale))}</div>` : ""}${i.note ? `<div class="n">${escape(i.note)}</div>` : ""}</td><td>${money(i.lineTotal)}</td></tr>`).join("");
  w.document.write(`<!doctype html><html dir="${locale === "ar" ? "rtl" : "ltr"}"><head><meta charset="utf-8"><title>${orderRef(o.number)}</title><style>
    body{font:14px system-ui,sans-serif;width:72mm;margin:0 auto;padding:8px}h1{font-size:18px;text-align:center;margin:4px 0}
    table{width:100%;border-collapse:collapse}td{padding:3px 0;vertical-align:top}td:last-child{text-align:end;white-space:nowrap}.n{font-size:12px}
    hr{border:0;border-top:1px dashed #000}.t{font-weight:700;font-size:16px}</style></head><body>
    <h1>${escape(storeName)}</h1><div style="text-align:center">${orderRef(o.number)} · ${new Date(o.createdAt).toLocaleTimeString(locale === "ar" ? "ar-EG" : "en-EG", { timeStyle: "short" })}</div><hr>
    <table>${rows}</table><hr>${o.note ? `<div>${escape(o.note)}</div><hr>` : ""}
    <table><tr><td></td><td class="t">${locale === "ar" ? "الإجمالي" : "Total"}</td><td class="t">${money(o.totals.total)}</td></tr></table>
    <script>window.onload=()=>{window.print();setTimeout(()=>window.close(),300)}</script></body></html>`);
  w.document.close();
}
const escape = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** التصميم M08: درج تفاصيل الطلب للتاجر (الأصناف والملاحظات، صافي المتجر، وقت التحضير، قبول وطباعة، رفض، صنف غير متوفر). */
export function OrderDrawer({
  o, storeName, busy, prep, onPrep, onClose, onAccept, onReject, onUnavailable,
}: {
  o: OrderView; storeName: string; busy: boolean; prep: number; onPrep: (m: number) => void; onClose: () => void;
  onAccept: (print: boolean) => void; onReject: (r: RejectReason) => void; onUnavailable: (itemIds: string[]) => void;
}) {
  const t = useTranslations("merchant.drawer");
  const tt = useTranslations();
  const locale = useLocale() as "ar" | "en";
  const [mode, setMode] = useState<"view" | "reject" | "missing">("view");
  const [reason, setReason] = useState<RejectReason>("TOO_BUSY");
  const [missing, setMissing] = useState<string[]>([]);
  const [now, setNow] = useState(() => Date.now());
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    ref.current?.focus();
    return () => { clearInterval(id); document.removeEventListener("keydown", esc); };
  }, [onClose]);
  const money = (v: number) => formatMoney(v, locale);
  const isNew = o.status === "PENDING";
  const left = o.decisionDeadline ? Math.max(0, Math.ceil((new Date(o.decisionDeadline).getTime() - now) / 1000)) : null;
  const commission = o.commissionBps != null ? Math.round((o.totals.subtotal * o.commissionBps) / 10_000) : null;
  const net = commission != null ? o.totals.subtotal - commission : null;
  const time = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", { timeStyle: "short" });

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="presentation">
      <button type="button" aria-label={tt("common.close")} onClick={onClose} className="absolute inset-0 bg-black/25 backdrop-blur-[2px]" />
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={orderRef(o.number)} className="ms-glass ms-screen-enter relative m-3 flex w-full max-w-[440px] flex-col gap-4 overflow-y-auto rounded-[24px] bg-white/95 p-5 outline-none">
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col">
            <h2 className="text-[22px] font-bold" dir="ltr">{orderRef(o.number)}</h2>
            <span className="text-caption text-muted">{fmtDate(time, o.createdAt)}</span>
          </div>
          <button type="button" onClick={onClose} aria-label={tt("common.close")} className="ms-glass grid size-10 place-items-center rounded-full"><X className="size-5" aria-hidden /></button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="info">{tt(`orders.status.${o.status}`)}</Badge>
          <Badge tone="neutral" dot={false}>{tt(`orders.payment.${o.paymentMethod}`)}</Badge>
          {isNew && left != null && (
            <span className="ms-auto flex items-center gap-1 text-[13px] font-semibold text-danger" role="timer">
              <Clock className="size-4" aria-hidden />{t("autoReject", { time: `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` })}
            </span>
          )}
        </div>
        <ul className="ms-glass-flat flex flex-col rounded-[16px] px-3.5" aria-label={t("items")}>
          {o.items.map((i) => (
            <li key={i.id} className={`flex items-start gap-3 border-b border-black/5 py-3 last:border-0 ${i.removed || i.unavailable ? "text-muted line-through" : ""}`}>
              {mode === "missing" && <input type="checkbox" aria-label={i.name} checked={missing.includes(i.id)} onChange={(e) => setMissing((m) => (e.target.checked ? [...m, i.id] : m.filter((x) => x !== i.id)))} className="mt-1 size-4 accent-[var(--ms-mint-700)]" />}
              <span className="font-bold tabular-nums">×{i.quantity}</span>
              <span className="flex flex-1 flex-col">
                <span>{locale === "en" && i.nameEn ? i.nameEn : i.name}</span>
                {itemOptionsText(i, locale) && <span className="text-caption text-muted">+ {itemOptionsText(i, locale)}</span>}
                {i.note && <span className="text-caption text-[#C2410C]">{i.note}</span>}
              </span>
              <span className="tabular-nums">{money(i.lineTotal)}</span>
            </li>
          ))}
        </ul>
        {o.note && (
          <p className="flex items-start gap-2 rounded-[14px] bg-[#FEF9C3] px-3.5 py-3 text-[13px] text-[#854D0E]">
            <MessageSquare className="mt-0.5 size-4 shrink-0" aria-hidden />{t("customerNote", { note: o.note })}
          </p>
        )}
        <dl className="grid grid-cols-[1fr_auto] gap-y-2 text-[14px]">
          <dt>{t("subtotal")}</dt><dd className="tabular-nums">{money(o.totals.subtotal)}</dd>
          {commission != null && (<><dt>{t("commission")}</dt><dd className="tabular-nums">− {money(commission)}</dd></>)}
          {net != null && (<><dt className="text-[16px] font-bold">{t("net")}</dt><dd className="text-[16px] font-bold tabular-nums">{money(net)}</dd></>)}
        </dl>
        {isNew && mode === "view" && (
          <>
            <div className="flex flex-col gap-2">
              <span className="text-[13px] font-semibold">{t("prep")}</span>
              <div role="radiogroup" aria-label={t("prep")} className="ms-glass-flat grid grid-cols-4 rounded-full p-1">
                {PREP.map((m) => (
                  <button key={m} type="button" role="radio" aria-checked={prep === m} onClick={() => onPrep(m)} className="rounded-full py-1.5 text-[13px] font-medium aria-checked:bg-white aria-checked:font-bold aria-checked:shadow-e1">
                    {t("min", { n: m })}
                  </button>
                ))}
              </div>
            </div>
            <button type="button" onClick={() => setMode("missing")} className="self-start text-[13px] text-muted underline underline-offset-4">{t("missingLink")}</button>
          </>
        )}
        {mode === "missing" && (
          <div className="flex flex-col gap-2 rounded-[14px] bg-black/[.03] p-3">
            <p className="text-[13px]">{t("missingHint")}</p>
            <div className="flex gap-2">
              <Button size="sm" variant="danger" disabled={!missing.length || busy} onClick={() => onUnavailable(missing)}>{t("missingSend")}</Button>
              <Button size="sm" variant="ghost" onClick={() => { setMode("view"); setMissing([]); }}>{tt("common.cancel")}</Button>
            </div>
          </div>
        )}
        {isNew && mode === "reject" && (
          <label className="flex flex-col gap-1 text-[13px] font-semibold">
            {tt("merchant.orders.rejectReason")}
            <select className="min-h-10 rounded-[12px] border-0 bg-surface-muted px-3 text-label font-normal" value={reason} onChange={(e) => setReason(e.target.value as RejectReason)}>
              {REASONS.map((r) => <option key={r} value={r}>{tt(`orders.rejectReason.${r}`)}</option>)}
            </select>
          </label>
        )}
        <div className="flex-1" />
        {isNew && mode !== "missing" && (
          <div className="grid grid-cols-[1fr_1.6fr] gap-2">
            {mode === "reject" ? (
              <>
                <Button variant="ghost" onClick={() => setMode("view")}>{tt("common.cancel")}</Button>
                <Button variant="danger" size="lg" disabled={busy} onClick={() => onReject(reason)}>{tt("merchant.orders.confirmReject")}</Button>
              </>
            ) : (
              <>
                <Button variant="outline" size="lg" onClick={() => setMode("reject")}>{tt("merchant.orders.reject")}</Button>
                <Button variant="brand" size="lg" disabled={busy} onClick={() => onAccept(true)}>{t("acceptPrint")}</Button>
              </>
            )}
          </div>
        )}
        {!isNew && <Button variant="outline" onClick={() => printReceipt(o, storeName, locale)}>{t("print")}</Button>}
      </div>
    </div>
  );
}
