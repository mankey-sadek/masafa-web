"use client";

import { ApiError, unwrap } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Button, Input, useToast } from "@masafa/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";

export type PayoutAccount = { bankName?: string; holderName?: string; ibanLast4?: string; ibanMasked?: string; updatedAt?: string };

let mockAccount: PayoutAccount = { bankName: "البنك الأهلي المصري", holderName: "مطعم الشيف", ibanLast4: "0002", ibanMasked: "EG38 **** **** **** 0002" };

/** IBAN مصري: EG + 27 رقم ومتحقق بـ mod 97 (نفس فحص الخادم، علشان الخطأ يظهر قبل إرسال الرمز). */
export function validIban(raw: string) {
  const v = raw.replace(/\s+/g, "").toUpperCase();
  if (!/^EG\d{27}$/.test(v)) return false;
  const moved = (v.slice(4) + v.slice(0, 4)).replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
  let r = 0;
  for (const ch of moved) r = (r * 10 + Number(ch)) % 97;
  return r === 1;
}

/** التصميم M09: الحساب البنكي للتسويات. التغيير يحتاج رمزًا على جوال المالك (step-up OTP). */
export function BankAccount({ storeId }: { storeId: string }) {
  const t = useTranslations("merchant.settings.bank");
  const { api, mock } = useApi();
  const qc = useQueryClient();
  const toast = useToast();
  const key = ["merchant", "payout-account", storeId, mock];
  const acc = useQuery({
    queryKey: key,
    queryFn: async (): Promise<PayoutAccount> =>
      mock ? mockAccount : (unwrap(await api.GET("/payout-accounts/me", { params: { query: { storeId } } })) as unknown as PayoutAccount),
  });
  const [edit, setEdit] = useState(false);
  const [form, setForm] = useState({ bankName: "", holderName: "", iban: "" });
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const reset = () => { setEdit(false); setSentTo(null); setCode(""); setErr(null); };

  const send = useMutation({
    mutationFn: async () => (mock ? { phoneMasked: "+20 10 xxxx 0010" } : (unwrap(await api.POST("/auth/step-up/otp")) as unknown as { phoneMasked: string })),
    onSuccess: (r) => { setSentTo(r.phoneMasked); setErr(null); },
    onError: (e) => setErr(e instanceof ApiError && e.status === 429 ? t("errors.tooMany") : t("errors.generic")),
  });
  const save = useMutation({
    mutationFn: async () => {
      const body = { storeId, bankName: form.bankName.trim(), holderName: form.holderName.trim(), iban: form.iban.replace(/\s+/g, ""), otpCode: code };
      if (mock) {
        if (code !== "424242") throw new ApiError(401, { statusCode: 401, code: "OTP_INVALID", message: "" });
        mockAccount = { bankName: body.bankName, holderName: body.holderName, ibanLast4: body.iban.slice(-4), ibanMasked: `${body.iban.slice(0, 4)} **** **** **** ${body.iban.slice(-4)}` };
        return mockAccount;
      }
      return unwrap(await api.PUT("/payout-accounts/me", { body }));
    },
    onSuccess: () => { reset(); toast({ message: t("saved") }); void qc.invalidateQueries({ queryKey: key }); },
    onError: (e) => {
      const c = e instanceof ApiError ? e.code : undefined;
      setErr(c === "INVALID_IBAN" ? t("errors.iban") : c === "OTP_INVALID" ? t("errors.code") : c === "OTP_LOCKED" ? t("errors.tooMany") : t("errors.generic"));
    },
  });

  const a = acc.data;
  if (!edit) {
    return (
      <>
        <ReadField label={t("bankName")} value={acc.isPending ? "…" : a?.bankName} />
        <ReadField label={t("accountName")} value={acc.isPending ? "…" : a?.holderName} />
        <ReadField label="IBAN" value={acc.isPending ? "…" : a?.ibanMasked} ltr />
        <div className="flex items-center justify-between gap-3">
          <p className="text-caption text-muted">{a?.ibanLast4 ? t("note") : t("empty")}</p>
          <Button variant="outline" size="sm" onClick={() => { setForm({ bankName: a?.bankName ?? "", holderName: a?.holderName ?? "", iban: "" }); setEdit(true); }}>{a?.ibanLast4 ? t("change") : t("add")}</Button>
        </div>
      </>
    );
  }
  const ibanOk = validIban(form.iban);
  const ready = form.bankName.trim().length >= 2 && form.holderName.trim().length >= 3 && ibanOk;
  return (
    <form className="flex flex-col gap-3" aria-label={t("title")} onSubmit={(e) => { e.preventDefault(); if (sentTo) save.mutate(); else if (ready) send.mutate(); }}>
      <Input label={t("bankName")} value={form.bankName} maxLength={80} disabled={!!sentTo} onChange={(e) => setForm({ ...form, bankName: e.target.value })} />
      <Input label={t("accountName")} value={form.holderName} maxLength={100} disabled={!!sentTo} onChange={(e) => setForm({ ...form, holderName: e.target.value })} />
      <Input label="IBAN" dir="ltr" value={form.iban} maxLength={40} placeholder="EG00 0000 0000 0000 0000 0000 0000 0" disabled={!!sentTo} onChange={(e) => setForm({ ...form, iban: e.target.value })} error={form.iban && !ibanOk ? t("errors.iban") : undefined} />
      {sentTo && <Input label={t("code", { phone: sentTo })} dir="ltr" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />}
      {err && <p role="alert" className="text-caption text-danger">{err}</p>}
      <div className="flex gap-2">
        {sentTo ? (
          <Button type="submit" disabled={code.length < 4 || save.isPending}>{t("confirm")}</Button>
        ) : (
          <Button type="submit" disabled={!ready || send.isPending}>{t("sendCode")}</Button>
        )}
        <Button type="button" variant="ghost" onClick={reset}>{t("cancel")}</Button>
      </div>
    </form>
  );
}

export function ReadField({ label, value, ltr }: { label: string; value?: string | null; ltr?: boolean }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-label font-semibold text-muted">{label}</span>
      <div dir={ltr ? "ltr" : undefined} className={`flex min-h-input items-center rounded-[12px] bg-white/75 px-3 text-body-lg ${ltr ? "justify-end" : ""}`}>{value || "—"}</div>
    </div>
  );
}
