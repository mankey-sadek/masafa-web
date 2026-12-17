"use client";

import { ApiError, unwrap } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Button, Input, useToast } from "@masafa/ui";
import { formatMoney, parsePounds } from "@masafa/utils";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";

const MAX = 100_000; // قرش لكل عملية حسب payments

/** تعويض العميل في محفظته على حساب المنصة (طلب كاش أو تجربة سيئة). referenceId = الطلب/المشوار/الطرد. */
export function GoodwillCredit({ customerId, referenceId, onDone }: { customerId: string; referenceId?: string; onDone?: () => void }) {
  const t = useTranslations("admin.goodwill");
  const c = useTranslations("common");
  const locale = useLocale() as "ar" | "en";
  const { api, mock } = useApi();
  const toast = useToast();
  const qc = useQueryClient();
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string>();
  const credit = useMutation({
    mutationFn: async (piasters: number) => {
      if (mock) {
        await new Promise((r) => setTimeout(r, 250));
        return { customerId, balance: piasters };
      }
      return unwrap(
        await api.POST("/admin/wallets/customers/{customerId}/credit", { params: { path: { customerId } }, body: { amount: piasters, reason: reason.trim(), ...(referenceId ? { referenceId } : {}) } }),
      ) as unknown as { customerId: string; balance: number };
    },
    onSuccess: (res, piasters) => {
      setAmount("");
      setReason("");
      setError(undefined);
      // الرصيد وسجل الحركات وإجماليات العميل يتحدثوا فورًا بدل ما يفضلوا على القيمة القديمة
      void qc.invalidateQueries({ queryKey: ["admin", "customer-wallet", customerId] });
      void qc.invalidateQueries({ queryKey: ["admin", "customer-summary", customerId] });
      void qc.invalidateQueries({ queryKey: ["admin", "customer", customerId] });
      toast({ message: t("done", { amount: formatMoney(piasters, locale), balance: formatMoney(res.balance, locale) }) });
      onDone?.();
    },
    onError: (e) => setError(e instanceof ApiError && e.status === 403 ? t("forbidden") : c("error")),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const p = parsePounds(amount);
    if (!p || p <= 0 || p > MAX) return setError(t("amountRange", { max: formatMoney(MAX, locale) }));
    if (!reason.trim()) return setError(t("reasonRequired"));
    credit.mutate(p);
  };
  return (
    <form className="flex flex-wrap items-end gap-2" onSubmit={submit} aria-label={t("title")}>
      <div className="w-32">
        <Input label={t("amount")} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
      </div>
      <div className="min-w-48 flex-1">
        <Input label={t("reason")} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
      </div>
      <Button type="submit" size="sm" variant="primary" disabled={credit.isPending}>{t("submit")}</Button>
      {error && <p role="alert" className="w-full text-caption text-danger">{error}</p>}
    </form>
  );
}
