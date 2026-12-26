"use client";

import { unwrap, type CursorPage, type OrderStatus, type OrderView, type RejectReason, itemOptionsText } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, Button, EmptyState, ErrorState, LoadingState, PageHeader, Switch } from "@masafa/ui";
import { formatMoney, formatNumber, orderRef, fmtDate } from "@masafa/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, BellRing, Clock, ReceiptText } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { catalogMocks, type MerchantStore } from "@/lib/catalog";
import { useNewOrderAlert } from "@/lib/use-new-order-alert";
import { AcceptTimer } from "./accept-timer";
import { useMerchantPrefs } from "@/lib/merchant-prefs";
import { useStoreEvents } from "@/lib/use-store-events";
import { OrderDrawer, printReceipt } from "./order-drawer";
import { mockStoreOrders } from "./mock-store-orders";

type ColumnKey = "new" | "preparing" | "ready" | "pickedUp";

/** المندوب بيتحدد قبل ما الأكل يجهز: الطلب يفضل في التحضير لحد «جاهز». */
const isCooking = (o: OrderView) => o.status === "ACCEPTED" || (o.status === "ASSIGNED" && !o.readyAt);

const columns: { key: ColumnKey; statuses: OrderStatus[] }[] = [
  { key: "new", statuses: ["PENDING"] },
  { key: "preparing", statuses: ["ACCEPTED", "ITEM_UNAVAILABLE"] },
  { key: "ready", statuses: ["READY"] },
  { key: "pickedUp", statuses: ["ASSIGNED", "PICKED_UP"] },
];

const prepOptions = [10, 15, 20, 30, 45, 60];
const rejectReasons: RejectReason[] = ["TOO_BUSY", "OUT_OF_STOCK", "CLOSED", "OTHER"];
// لحظي عبر قناة store:<id> في خدمة التتبع، والاستطلاع احتياطي: 10 ثوانٍ بدون الاتصال و30 معه.
const POLL_MS = 10_000;
const POLL_LIVE_MS = 30_000;

const DOT: Record<ColumnKey, string> = { new: "bg-info", preparing: "bg-warning", ready: "bg-success", pickedUp: "bg-muted" };
const PILL: Record<ColumnKey, string> = { new: "bg-info-bg text-info", preparing: "bg-warning-bg text-warning", ready: "bg-success-bg text-success", pickedUp: "bg-surface-muted text-muted" };

/** لوحة الطلبات (التصميم 13): أعمدة رمادية فاتحة، كروت بيضاء، والجديد بإطار نعناعي. q = بحث برقم الطلب من الشريط العلوي. */
export function OrdersBoard({ storeId, q }: { storeId: string; q?: string }) {
  const t = useTranslations();
  const locale = useLocale() as "ar" | "en";
  const { api, mock } = useApi();
  const qc = useQueryClient();
  const alert = useNewOrderAlert();
  const { prefs } = useMerchantPrefs();
  const [alertsOn, setAlertsOn] = useState(false);
  const [prep, setPrep] = useState<Record<string, number>>({});
  const [reason, setReason] = useState<Record<string, RejectReason>>({});
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const store = useQuery({
    queryKey: ["merchant", "store", storeId, mock],
    queryFn: async (): Promise<MerchantStore> =>
      mock ? catalogMocks.store() : (unwrap(await api.GET("/merchant/stores/{storeId}", { params: { path: { storeId } } })) as unknown as MerchantStore),
  });
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  const seen = useRef<Set<string> | null>(null);
  const key = ["merchant", "orders", storeId, mock];

  const socket = useStoreEvents(storeId, !mock, () => void qc.invalidateQueries({ queryKey: key }));
  const query = useQuery({
    queryKey: key,
    queryFn: async (): Promise<CursorPage<OrderView>> => {
      if (mock) return mockStoreOrders.list();
      return unwrap(await api.GET("/merchant/orders", { params: { query: { storeId, limit: 100 } } })) as unknown as CursorPage<OrderView>;
    },
    refetchInterval: socket === "live" ? POLL_LIVE_MS : POLL_MS,
    refetchIntervalInBackground: true,
  });

  // تنبيه صوتي عند ظهور طلب جديد لم نره من قبل (لا ننبه على أول تحميل)
  useEffect(() => {
    const pending = (query.data?.items ?? []).filter((o) => o.status === "PENDING").map((o) => o.id);
    const fresh = seen.current ? pending.filter((id) => !seen.current!.has(id)) : [];
    if (fresh.length) {
      alert.play();
      if (prefs.browser && typeof Notification !== "undefined" && Notification.permission === "granted" && document.hidden) {
        new Notification(t("merchant.settings.newOrderTitle"), { body: t("merchant.settings.newOrderBody", { count: fresh.length }), tag: "ms-new-order" });
      }
    }
    if (query.data) seen.current = new Set([...(seen.current ?? []), ...pending]);
  }, [query.data, alert, prefs.browser, t]);

  // صوت متكرر كل ١٥ ثانية طالما يوجد طلب جديد لم يُقبل (حسب تفضيل التاجر)
  const hasPending = (query.data?.items ?? []).some((o) => o.status === "PENDING");
  useEffect(() => {
    if (!prefs.repeat || !hasPending || !alertsOn) return;
    const id = setInterval(() => alert.play(), 15_000);
    return () => clearInterval(id);
  }, [prefs.repeat, hasPending, alertsOn, alert]);

  const action = useMutation({
    mutationFn: async (a: { type: "accept"; id: string; prepMinutes: number } | { type: "reject"; id: string; reason: RejectReason } | { type: "ready" | "almostReady"; id: string } | { type: "unavailable"; id: string; itemIds: string[] }) => {
      if (mock) {
        if (a.type === "unavailable") return mockStoreOrders.unavailable(a.id, a.itemIds);
        if (a.type === "accept") return mockStoreOrders.accept(a.id, a.prepMinutes);
        if (a.type === "reject") return mockStoreOrders.reject(a.id, a.reason);
        if (a.type === "almostReady") return mockStoreOrders.almostReady(a.id);
        return mockStoreOrders.ready(a.id);
      }
      const path = { params: { path: { orderId: a.id } } };
      if (a.type === "unavailable") return unwrap(await api.POST("/merchant/orders/{orderId}/unavailable-items", { ...path, body: { itemIds: a.itemIds } }));
      if (a.type === "accept") return unwrap(await api.POST("/merchant/orders/{orderId}/accept", { ...path, body: { prepMinutes: a.prepMinutes } }));
      if (a.type === "reject") return unwrap(await api.POST("/merchant/orders/{orderId}/reject", { ...path, body: { reason: a.reason } }));
      if (a.type === "almostReady") return unwrap(await api.POST("/merchant/orders/{orderId}/almost-ready", path));
      return unwrap(await api.POST("/merchant/orders/{orderId}/ready", path));
    },
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  });

  if (query.isPending) return <LoadingState label={t("common.loading")} />;
  if (query.isError) return <ErrorState title={t("common.error")} retryLabel={t("common.retry")} onRetry={() => query.refetch()} error={query.error} />;

  const needle = q?.replace(/^MS-/i, "").trim();
  const orders = query.data.items.filter((o) => !needle || String(o.number).includes(needle));
  const summary = (o: OrderView) =>
    o.items
      .filter((i) => !i.removed)
      .map((i) => {
        const opts = itemOptionsText(i, locale);
        return `${i.quantity}× ${locale === "en" && i.nameEn ? i.nameEn : i.name}${opts ? ` (${opts})` : ""}`;
      })
      .join("، ");
  const timeFmt = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", { timeStyle: "short" });
  const minutesSince = (iso: string) => Math.max(0, Math.round((now - new Date(iso).getTime()) / 60_000));
  const unlockAlerts = async () => {
    await alert.unlock();
    alert.play();
    setAlertsOn(true);
    if (prefs.browser && typeof Notification !== "undefined" && Notification.permission === "default") void Notification.requestPermission();
  };

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={t("merchant.nav.orders")}
        subtitle={t("merchant.orders.subtitle")}
        actions={<BoardToolbar alertsOn={alertsOn} onAlerts={unlockAlerts} storeId={storeId} />}
      />
      {action.isError && <span role="alert" className="text-label text-danger">{t("common.error")}</span>}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
        {columns.map((col) => {
          const list = orders.filter((o) => (isCooking(o) ? col.key === "preparing" : col.statuses.includes(o.status)));
          return (
            <section key={col.key} className="ms-stagger flex min-h-[24rem] flex-col gap-3 rounded-card bg-black/[0.035] p-3" aria-labelledby={`col-${col.key}`}>
              <h2 id={`col-${col.key}`} className="flex items-center gap-2 px-1 text-label font-bold">
                {t(`merchant.orders.${col.key}`)}
                <span className={`inline-flex items-center gap-1 rounded-full px-2 text-caption font-semibold tabular-nums ${PILL[col.key]}`}>
                  <span aria-hidden className={`size-1.5 rounded-full ${DOT[col.key]}`} />
                  {list.length}
                </span>
              </h2>
              {list.length === 0 &&
                (col.key === "new" && !needle ? (
                  <EmptyState
                    title={t("merchant.orders.noNew")}
                    hint={t("merchant.orders.noNewHint")}
                    action={<Button variant="outline" size="sm" onClick={unlockAlerts}>{t("merchant.orders.testSound")}</Button>}
                  />
                ) : (
                  <div className="flex flex-1 flex-col items-center justify-center gap-2 text-caption text-muted">
                    <ReceiptText aria-hidden size={22} strokeWidth={1.6} />
                    {t("merchant.orders.emptyColumn")}
                  </div>
                ))}
              {list.map((o) => {
                const busy = action.isPending && action.variables?.id === o.id;
                const isNew = o.status === "PENDING";
                return (
                  <article
                    key={o.id}
                    aria-label={orderRef(o.number)}
                    className={`flex flex-col gap-2 rounded-lg bg-surface p-3 shadow-[0_1px_2px_rgba(0,0,0,.06),0_4px_14px_rgba(0,0,0,.05)] ${isNew ? "ms-new-order ring-2 ring-[var(--ms-mint-500)]" : ""}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="flex flex-col">
                        <button type="button" onClick={() => setOpenId(o.id)} aria-label={t("merchant.drawer.open", { ref: orderRef(o.number) })} className="text-start text-label font-bold underline-offset-4 hover:underline" dir="ltr">{orderRef(o.number)}</button>
                        {isNew && (
                          <span className="flex items-center gap-1 text-caption font-semibold text-link">
                            <span className="ms-pulse-dot !size-1.5" aria-hidden />
                            {t("merchant.orders.newTag")}
                          </span>
                        )}
                      </span>
                      <span className="flex flex-col items-end gap-0.5">
                        <span className="text-label font-bold tabular-nums">{formatMoney(o.totals.total, locale)}</span>
                        {isNew && o.acceptBy && <AcceptTimer deadline={o.acceptBy} />}
                      </span>
                    </div>
                    <p className="text-caption text-muted">{summary(o)}</p>
                    {o.note && <p className="rounded-sm bg-surface-muted p-2 text-caption">{t("orders.note")}: {o.note}</p>}
                    <div className="flex flex-wrap items-center gap-1.5 text-caption">
                      <Badge>{t(`orders.payment.${o.paymentMethod}`)}</Badge>
                      {o.status === "ITEM_UNAVAILABLE" && <Badge tone="danger">{t("orders.status.ITEM_UNAVAILABLE")}</Badge>}
                      {isCooking(o) && (
                        <span className="flex items-center gap-1 font-medium text-warning">
                          <Clock aria-hidden size={13} />
                          {t("merchant.orders.since", { n: formatNumber(minutesSince(o.createdAt), locale) })}
                          {o.estimatedReadyAt && <span className="text-muted"> · {t("orders.readyBy", { time: fmtDate(timeFmt, o.estimatedReadyAt) })}</span>}
                        </span>
                      )}
                      {o.status === "ACCEPTED" && o.almostReadyAt && <span className="text-muted">{t("merchant.orders.findingDriver")}</span>}
                      {o.status === "READY" && <span className="text-muted">{t("merchant.orders.waitingDriver")}</span>}
                      {(o.status === "ASSIGNED" || o.status === "PICKED_UP") && <span className="text-muted">{t(o.status === "ASSIGNED" ? "merchant.orders.assigned" : "orders.status.PICKED_UP")}</span>}
                    </div>

                    {isNew && rejecting !== o.id && (
                      <>
                        <label className="flex flex-col gap-1 text-caption font-semibold">
                          {t("merchant.orders.prepTime")}
                          <select
                            className="min-h-10 rounded-md border-0 bg-surface-muted px-3 text-label font-normal"
                            value={prep[o.id] ?? 15}
                            onChange={(e) => setPrep((p) => ({ ...p, [o.id]: Number(e.target.value) }))}
                          >
                            {prepOptions.map((m) => <option key={m} value={m}>{m}</option>)}
                          </select>
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          <Button size="sm" disabled={busy} onClick={() => action.mutate({ type: "accept", id: o.id, prepMinutes: prep[o.id] ?? 15 }, { onSuccess: () => { if (prefs.autoPrint) printReceipt(o, store.data?.nameAr ?? "", locale); } })}>
                            {t("merchant.orders.accept")}
                          </Button>
                          <Button size="sm" variant="outline" disabled={busy} onClick={() => setRejecting(o.id)}>
                            {t("merchant.orders.reject")}
                          </Button>
                        </div>
                      </>
                    )}
                    {isNew && rejecting === o.id && (
                      <>
                        <label className="flex flex-col gap-1 text-caption font-semibold">
                          {t("merchant.orders.rejectReason")}
                          <select
                            className="min-h-10 rounded-md border-0 bg-surface-muted px-3 text-label font-normal"
                            value={reason[o.id] ?? "TOO_BUSY"}
                            onChange={(e) => setReason((r) => ({ ...r, [o.id]: e.target.value as RejectReason }))}
                          >
                            {rejectReasons.map((r) => <option key={r} value={r}>{t(`orders.rejectReason.${r}`)}</option>)}
                          </select>
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          <Button size="sm" variant="danger" disabled={busy} onClick={() => action.mutate({ type: "reject", id: o.id, reason: reason[o.id] ?? "TOO_BUSY" })}>
                            {t("merchant.orders.confirmReject")}
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setRejecting(null)}>{t("common.cancel")}</Button>
                        </div>
                      </>
                    )}
                    {o.status === "ACCEPTED" && !o.almostReadyAt && !o.driverId && (
                      <Button size="sm" variant="outline" disabled={busy} onClick={() => action.mutate({ type: "almostReady", id: o.id })}>
                        {t("merchant.orders.almostReadyBtn")}
                      </Button>
                    )}
                    {isCooking(o) && (
                      <Button size="sm" variant="brand" disabled={busy} onClick={() => action.mutate({ type: "ready", id: o.id })}>
                        {t("merchant.orders.readyBtn")}
                      </Button>
                    )}
                  </article>
                );
              })}
            </section>
          );
        })}
      </div>
      {(() => {
        const o = openId ? query.data.items.find((x) => x.id === openId) : undefined;
        if (!o) return null;
        const done = () => setOpenId(null);
        return (
          <OrderDrawer
            o={o}
            storeName={store.data?.nameAr ?? ""}
            busy={action.isPending && action.variables?.id === o.id}
            prep={prep[o.id] ?? 15}
            onPrep={(m) => setPrep((p) => ({ ...p, [o.id]: m }))}
            onClose={done}
            onAccept={(print) => action.mutate({ type: "accept", id: o.id, prepMinutes: prep[o.id] ?? 15 }, { onSuccess: () => { if (print || prefs.autoPrint) printReceipt(o, store.data?.nameAr ?? "", locale); done(); } })}
            onReject={(r) => action.mutate({ type: "reject", id: o.id, reason: r }, { onSuccess: done })}
            onUnavailable={(itemIds) => action.mutate({ type: "unavailable", id: o.id, itemIds }, { onSuccess: done })}
          />
        );
      })()}
    </div>
  );
}

/** «المتجر يستقبل الطلبات» (إيقاف = isOpenOverride false، تشغيل = رجوع للمواعيد) + زر تنبيه الصوت. */
function BoardToolbar({ alertsOn, onAlerts, storeId }: { alertsOn: boolean; onAlerts: () => void; storeId: string }) {
  const t = useTranslations("merchant.orders");
  const { api, mock } = useApi();
  const qc = useQueryClient();
  const store = useQuery({
    queryKey: ["merchant", "store", storeId, mock],
    queryFn: async (): Promise<MerchantStore> =>
      mock ? catalogMocks.store() : (unwrap(await api.GET("/merchant/stores/{storeId}", { params: { path: { storeId } } })) as unknown as MerchantStore),
  });
  const patch = useMutation({
    mutationFn: async (isOpenOverride: boolean | null) =>
      mock ? catalogMocks.patchStore({ isOpenOverride }) : unwrap(await api.PATCH("/merchant/stores/{storeId}", { params: { path: { storeId } }, body: { isOpenOverride } as never })),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["merchant", "store", storeId] }),
  });
  const s = store.data;
  const live = s?.status === "ACTIVE";
  const receiving = !!s && live && s.isOpenOverride !== false;
  return (
    <>
      {s && live && (
        <label className="flex items-center gap-2 text-label font-medium">
          <Switch checked={receiving} disabled={patch.isPending} label={t("receiving")} onChange={(on) => patch.mutate(on ? null : false)} />
          <span className="flex flex-col">
            {t("receiving")}
            {receiving && !s.isOpen && <span className="text-caption text-muted">{t("outsideHours")}</span>}
          </span>
        </label>
      )}
      <Button variant="outline" size="sm" aria-pressed={alertsOn} onClick={onAlerts}>
        {alertsOn ? <BellRing aria-hidden size={16} strokeWidth={1.8} /> : <Bell aria-hidden size={16} strokeWidth={1.8} />}
        {alertsOn ? t("alertsOn") : t("enableAlerts")}
      </Button>
    </>
  );
}

