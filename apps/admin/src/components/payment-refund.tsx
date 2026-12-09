"use client";

import { ApiError, unwrap } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Button, Input, Select, useToast } from "@masafa/ui";
import { formatMoney, parsePounds } from "@masafa/utils";
import { useMutation } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";

/** استرداد على دفعة إلكترونية (بطاقة أو محفظة): POST /payments/{paymentId}/refund. على حساب إيراد المنصة. */
export function PaymentRefund({ paymentId, max, onDone }: { paymentId: string; max: number; onDone?: () => void }) {
  const t = useTranslations("admin.refund");
  const c = useTranslations("common");
  const locale = useLocale() as "ar" | "en";
  const { api, mock } = useApi();
  const toast = useToast();
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [to, setTo] = useState<"wallet" | "card">("wallet");
  const [error, setError] = useState<string>();
  const refund = useMutation({
    mutationFn: async (piasters: number) => {
      const body = { amount: piasters, reason: reason.trim(), toWallet: to === "wallet" };
      if (mock) {
        await new Promise((r) => setTimeout(r, 250));
        if (piasters > max) throw new ApiError(409, { code: "REFUND_EXCEEDS_PAYMENT", message: "" } as never);
        return { paymentId, refundedAmount: piasters, status: "REFUNDED", toWallet: body.toWallet };
      }
      return unwrap(await api.POST("/payments/{paymentId}/refund", { params: { path: { paymentId } }, body }));
    },
    onSuccess: (_, piasters) => {
      setAmount("");
      setReason("");
      setError(undefined);
      toast({ message: t(to === "wallet" ? "doneWallet" : "doneCard", { amount: formatMoney(piasters, locale) }) });
      onDone?.();
    },
    onError: (e) => {
      const code = e instanceof ApiError ? e.code : undefined;
      setError(
        e instanceof ApiError && e.status === 403
          ? t("forbidden")
          : code === "REFUND_EXCEEDS_PAYMENT" || code === "REFUND_EXCEEDS_CARD" || code === "PAYMENT_NOT_CAPTURED"
            ? t(`errors.${code}`)
            : c("error"),
      );
    },
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const p = parsePounds(amount);
    if (!p || p <= 0 || p > max) return setError(t("amountRange", { max: formatMoney(max, locale) }));
    if (!reason.trim()) return setError(t("reasonRequired"));
    refund.mutate(p);
  };
  return (
    <form className="flex flex-wrap items-end gap-2" onSubmit={submit} aria-label={t("title")}>
      <div className="w-32">
        <Input label={t("amount")} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
      </div>
      <div className="w-44">
        <Select label={t("to")} value={to} onChange={(e) => setTo(e.target.value as "wallet" | "card")}>
          <option value="wallet">{t("toWallet")}</option>
          <option value="card">{t("toCard")}</option>
        </Select>
      </div>
      <div className="min-w-48 flex-1">
        <Input label={t("reason")} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
      </div>
      <Button type="submit" size="sm" variant="primary" disabled={refund.isPending}>{t("submit")}</Button>
      {error && <p role="alert" className="w-full text-caption text-danger">{error}</p>}
    </form>
  );
}
