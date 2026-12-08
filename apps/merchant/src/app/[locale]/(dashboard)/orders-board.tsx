"use client";

import { ORDER_STATUS_TONE, unwrap, type CursorPage, type OrderStatus, type OrderView, type RejectReason } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, Button, Card, EmptyState, ErrorState, LoadingState } from "@masafa/ui";
import { formatMoney } from "@masafa/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, BellRing } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { useNewOrderAlert } from "@/lib/use-new-order-alert";
import { mockStoreOrders } from "./mock-store-orders";

type ColumnKey = "new" | "preparing" | "ready" | "pickedUp";

const columns: { key: ColumnKey; statuses: OrderStatus[] }[] = [
  { key: "new", statuses: ["PENDING"] },
  { key: "preparing", statuses: ["ACCEPTED", "ITEM_UNAVAILABLE"] },
  { key: "ready", statuses: ["READY"] },
  { key: "pickedUp", statuses: ["ASSIGNED", "PICKED_UP"] },
];

const prepOptions = [10, 15, 20, 30, 45, 60];
const rejectReasons: RejectReason[] = ["TOO_BUSY", "OUT_OF_STOCK", "CLOSED", "OTHER"];
// حتى يجهز تنبيه WebSocket (المرحلة 3) نسحب الطلبات كل 10 ثوانٍ
const POLL_MS = 10_000;

export function OrdersBoard({ storeId }: { storeId: string }) {
  const t = useTranslations();
  const locale = useLocale() as "ar" | "en";
  const { api, mock } = useApi();
  const qc = useQueryClient();
  const alert = useNewOrderAlert();
  const [alertsOn, setAlertsOn] = useState(false);
  const [prep, setPrep] = useState<Record<string, number>>({});
  const [reason, setReason] = useState<Record<string, RejectReason>>({});
  const seen = useRef<Set<string> | null>(null);
  const key = ["merchant", "orders", storeId, mock];

  const query = useQuery({
    queryKey: key,
    queryFn: async (): Promise<CursorPage<OrderView>> => {
      if (mock) return mockStoreOrders.list();
      return unwrap(await api.GET("/merchant/orders", { params: { query: { storeId, limit: 100 } } })) as unknown as CursorPage<OrderView>;
    },
    refetchInterval: POLL_MS,
    refetchIntervalInBackground: true,
  });

  // تنبيه صوتي عند ظهور طلب جديد لم نره من قبل (لا ننبه على أول تحميل)
  useEffect(() => {
    const pending = (query.data?.items ?? []).filter((o) => o.status === "PENDING").map((o) => o.id);
    if (seen.current && pending.some((id) => !seen.current!.has(id))) alert.play();
    if (query.data) seen.current = new Set([...(seen.current ?? []), ...pending]);
  }, [query.data, alert]);

  const action = useMutation({
    mutationFn: async (a: { type: "accept"; id: string; prepMinutes: number } | { type: "reject"; id: string; reason: RejectReason } | { type: "ready"; id: string }) => {
      if (mock) {
        if (a.type === "accept") return mockStoreOrders.accept(a.id, a.prepMinutes);
        if (a.type === "reject") return mockStoreOrders.reject(a.id, a.reason);
        return mockStoreOrders.ready(a.id);
      }
      const path = { params: { path: { orderId: a.id } } };
      if (a.type === "accept") return unwrap(await api.POST("/merchant/orders/{orderId}/accept", { ...path, body: { prepMinutes: a.prepMinutes } }));
      if (a.type === "reject") return unwrap(await api.POST("/merchant/orders/{orderId}/reject", { ...path, body: { reason: a.reason } }));
      return unwrap(await api.POST("/merchant/orders/{orderId}/ready", path));
    },
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  });

  if (query.isPending) return <LoadingState label={t("common.loading")} />;
  if (query.isError) return <ErrorState title={t("common.error")} retryLabel={t("common.retry")} onRetry={() => query.refetch()} error={query.error} />;

  const orders = query.data.items;
  const timeFmt = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", { timeStyle: "short" });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          aria-pressed={alertsOn}
          onClick={async () => {
            await alert.unlock();
            alert.play();
            setAlertsOn(true);
          }}
        >
          {alertsOn ? <BellRing aria-hidden size={18} strokeWidth={1.8} /> : <Bell aria-hidden size={18} strokeWidth={1.8} />}
          {alertsOn ? t("merchant.orders.alertsOn") : t("merchant.orders.enableAlerts")}
        </Button>
        {action.isError && <span role="alert" className="text-label text-danger">{t("common.error")}</span>}
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {columns.map((col) => {
          const list = orders.filter((o) => col.statuses.includes(o.status));
          return (
            <section key={col.key} className="ms-stagger flex flex-col gap-3" aria-labelledby={`col-${col.key}`}>
              <h2 id={`col-${col.key}`} className="flex items-center gap-2 text-h3 font-semibold">
                {t(`merchant.orders.${col.key}`)} <Badge tone={ORDER_STATUS_TONE[col.statuses[0]!]}>{list.length}</Badge>
              </h2>
              {list.length === 0 &&
                (col.key === "new" ? (
                  <EmptyState
                    title={t("merchant.orders.noNew")}
                    hint={t("merchant.orders.noNewHint")}
                    action={
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={async () => {
                          await alert.unlock();
                          alert.play();
                          setAlertsOn(true);
                        }}
                      >
                        {t("merchant.orders.testSound")}
                      </Button>
                    }
                  />
                ) : (
                  <EmptyState title={t("common.empty")} />
                ))}
              {list.map((o) => {
                const busy = action.isPending && action.variables?.id === o.id;
                return (
                  <Card key={o.id} className={col.key === "new" ? "ms-new-order flex flex-col gap-3" : "flex flex-col gap-3"}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 font-bold" dir="ltr">
                        {col.key === "new" && <span className="ms-pulse-dot" aria-hidden />}#{o.number}
                      </span>
                      <span className="tabular-nums font-semibold">{formatMoney(o.totals.total, locale)}</span>
                    </div>
                    <ul className="text-body text-muted">
                      {o.items.filter((i) => !i.removed).map((i) => (
                        <li key={i.id} className={i.unavailable ? "text-danger line-through" : undefined}>
                          {i.quantity}× {locale === "en" && i.nameEn ? i.nameEn : i.name}
                        </li>
                      ))}
                    </ul>
                    {o.note && <p className="rounded-sm bg-surface-muted p-2 text-label">{t("orders.note")}: {o.note}</p>}
                    <div className="flex flex-wrap gap-2 text-caption">
                      <Badge>{t(`orders.payment.${o.paymentMethod}`)}</Badge>
                      {o.status === "ITEM_UNAVAILABLE" && <Badge tone="danger">{t("orders.status.ITEM_UNAVAILABLE")}</Badge>}
                      {o.status === "ASSIGNED" && <Badge tone="brand">{t("merchant.orders.assigned")}</Badge>}
                      {o.estimatedReadyAt && o.status === "ACCEPTED" && (
                        <Badge tone="warning">{t("orders.readyBy", { time: timeFmt.format(new Date(o.estimatedReadyAt)) })}</Badge>
                      )}
                    </div>

                    {o.status === "PENDING" && (
                      <>
                        <label className="flex flex-col gap-1 text-label font-semibold">
                          {t("merchant.orders.prepTime")}
                          <select
                            className="min-h-touch rounded-md border border-border bg-surface px-2 font-normal"
                            value={prep[o.id] ?? 15}
                            onChange={(e) => setPrep((p) => ({ ...p, [o.id]: Number(e.target.value) }))}
                          >
                            {prepOptions.map((m) => (
                              <option key={m} value={m}>{m}</option>
                            ))}
                          </select>
                        </label>
                        <label className="flex flex-col gap-1 text-label font-semibold">
                          {t("merchant.orders.rejectReason")}
                          <select
                            className="min-h-touch rounded-md border border-border bg-surface px-2 font-normal"
                            value={reason[o.id] ?? "TOO_BUSY"}
                            onChange={(e) => setReason((r) => ({ ...r, [o.id]: e.target.value as RejectReason }))}
                          >
                            {rejectReasons.map((r) => (
                              <option key={r} value={r}>{t(`orders.rejectReason.${r}`)}</option>
                            ))}
                          </select>
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          <Button disabled={busy} onClick={() => action.mutate({ type: "accept", id: o.id, prepMinutes: prep[o.id] ?? 15 })}>
                            {t("merchant.orders.accept")}
                          </Button>
                          <Button variant="outline" disabled={busy} onClick={() => action.mutate({ type: "reject", id: o.id, reason: reason[o.id] ?? "TOO_BUSY" })}>
                            {t("merchant.orders.reject")}
                          </Button>
                        </div>
                      </>
                    )}
                    {o.status === "ACCEPTED" && (
                      <Button variant="brand" disabled={busy} onClick={() => action.mutate({ type: "ready", id: o.id })}>
                        {t("merchant.orders.ready")}
                      </Button>
                    )}
                  </Card>
                );
              })}
            </section>
          );
        })}
      </div>
    </div>
  );
}
