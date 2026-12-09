"use client";

import { unwrap } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Card, CardTitle } from "@masafa/ui";
import { formatMoney, orderRef } from "@masafa/utils";
import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";

type Tx = { id: string; direction: "DEBIT" | "CREDIT"; amount: number; kind: string; referenceNumber?: number | null; createdAt: string };
type CustomerWallet = { balance: number; currency: string; transactions: Tx[] };

const MOCK: CustomerWallet = {
  balance: 12_550,
  currency: "EGP",
  transactions: [
    { id: "3", direction: "CREDIT", amount: 4_500, kind: "REFUND", referenceNumber: 10021, createdAt: new Date(Date.now() - 86_400_000).toISOString() },
    { id: "2", direction: "DEBIT", amount: 8_000, kind: "WALLET_PAYMENT", referenceNumber: 10017, createdAt: new Date(Date.now() - 3 * 86_400_000).toISOString() },
    { id: "1", direction: "CREDIT", amount: 16_050, kind: "TOPUP", referenceNumber: null, createdAt: new Date(Date.now() - 9 * 86_400_000).toISOString() },
  ],
};

/** التصميم A20: محفظة العميل (الرصيد وآخر الحركات) من GET /v1/admin/wallets/customers/{id}. */
export function CustomerWalletCard({ id }: { id: string }) {
  const t = useTranslations("admin.customerProfile");
  const locale = useLocale() as "ar" | "en";
  const { api, mock } = useApi();
  const w = useQuery({
    queryKey: ["admin", "customer-wallet", id, mock],
    queryFn: async (): Promise<CustomerWallet> =>
      mock ? MOCK : (unwrap(await api.GET("/admin/wallets/customers/{customerId}", { params: { path: { customerId: id } } })) as unknown as CustomerWallet),
  });
  const money = (v: number) => formatMoney(v, locale);
  const kind = (k: string) => (t.has(`walletKind.${k}`) ? t(`walletKind.${k}`) : k);
  return (
    <Card className="flex flex-col gap-3" role="region" aria-label={t("wallet")}>
      <CardTitle>{t("wallet")}</CardTitle>
      <span className="text-[30px] font-bold tabular-nums">{w.data ? money(w.data.balance) : w.isPending ? "…" : "—"}</span>
      {w.data && w.data.transactions.length > 0 && (
        <ul className="flex flex-col gap-1.5 text-[13px]">
          {w.data.transactions.slice(0, 5).map((x) => (
            <li key={x.id} className="flex items-center justify-between gap-2">
              <span className={x.direction === "CREDIT" ? "text-[var(--ms-mint-700)]" : ""}>
                {kind(x.kind)}{x.referenceNumber ? <> <span dir="ltr">{orderRef(x.referenceNumber)}</span></> : null}
              </span>
              <span dir="ltr" className={`tabular-nums ${x.direction === "CREDIT" ? "text-[var(--ms-mint-700)]" : ""}`}>{x.direction === "CREDIT" ? "+" : "−"} {money(x.amount)}</span>
            </li>
          ))}
        </ul>
      )}
      {w.data && w.data.transactions.length === 0 && <p className="text-[13px] text-muted">{t("noWalletTx")}</p>}
    </Card>
  );
}
