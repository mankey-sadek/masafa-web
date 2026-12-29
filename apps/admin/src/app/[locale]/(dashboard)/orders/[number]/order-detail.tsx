"use client";

import { ORDER_STATUS_TONE, unwrap, type CursorPage, type OrderStatus, type OrderView, itemOptionsText } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, Button, Card, CardTitle, EmptyState, ErrorState, LoadingState, PageHeader } from "@masafa/ui";
import { bpsToPercent, formatMoney, formatNumber, orderRef, fmtDate } from "@masafa/utils";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronLeft, MessageSquare, Wallet } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { RefundPanel } from "@/components/refund-panel";
import { Link } from "@/i18n/navigation";
import { NameCell } from "../../reports/reports-view";
import { CancelOrderAction, OrderNotes, ReassignAction } from "./order-admin-bits";
import { OrderOffers } from "./order-offers";
import { AssignDriverAction, waitsForDriver } from "../assign-driver";
import { fetchMockOrderDetail, fetchMockOrders, type OrderDetail } from "../mock-orders";

const FLOW: OrderStatus[] = ["PENDING", "ACCEPTED", "READY", "PICKED_UP", "DELIVERED"];
const LATE_MS = 15 * 60_000;

function useOrder(number: string) {
  const { api, mock } = useApi();
  return useQuery({
    queryKey: ["admin", "order", number, mock],
    refetchInterval: 30_000,
    queryFn: async (): Promise<(OrderDetail & { listed: OrderView & { customerName?: string | null; storeName?: string | null; driverName?: string | null } }) | null> => {
      const page = mock
        ? await fetchMockOrders({ q: number, limit: 1 })
        : (unwrap(await api.GET("/admin/orders", { params: { query: { q: number, limit: 1 } } })) as unknown as CursorPage<OrderView>);
      const listed = page.items[0];
      if (!listed) return null;
      const full = mock
        ? await fetchMockOrderDetail(listed.id)
        : (unwrap(await api.GET("/orders/{orderId}", { params: { path: { orderId: listed.id } } })) as unknown as OrderDetail);
      return { ...full, listed };
    },
  });
}

/** خريطة مبسطة: المتجر والعميل من الإحداثيات، والمسار بينهم، والمندوب في النص لو في الطريق. */
function RouteMap({ o }: { o: OrderDetail }) {
  const t = useTranslations("admin.order");
  if (!o.pickup || !o.dropoff) return null;
  const W = 640, H = 250, pad = 70;
  const lngs = [o.pickup.lng, o.dropoff.lng], lats = [o.pickup.lat, o.dropoff.lat];
  const x = (lng: number) => pad + ((lng - Math.min(...lngs)) / (Math.max(...lngs) - Math.min(...lngs) || 1)) * (W - 2 * pad);
  const y = (lat: number) => H - pad - ((lat - Math.min(...lats)) / (Math.max(...lats) - Math.min(...lats) || 1)) * (H - 2 * pad);
  const a = { x: x(o.pickup.lng), y: y(o.pickup.lat) }, b = { x: x(o.dropoff.lng), y: y(o.dropoff.lat) };
  const moving = o.status === "PICKED_UP" || o.status === "ASSIGNED";
  return (
    <Card className="overflow-hidden !p-0" role="img" aria-label={moving ? `${t("map")} · ${t("driverOnWay")}` : t("map")}>
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-[260px] w-full bg-[#EFE9E3]" preserveAspectRatio="xMidYMid slice">
        {[[40, 30, 90, 40], [170, 30, 110, 40], [500, 30, 90, 40], [40, 170, 90, 50], [470, 160, 140, 50]].map(([rx, ry, rw, rh], i) => (
          <rect key={i} x={rx} y={ry} width={rw} height={rh} fill="#E2DBD3" />
        ))}
        <path d={`M0 ${H * 0.55} Q ${W / 2} ${H * 0.45} ${W} ${H * 0.6}`} stroke="#fff" strokeWidth="14" fill="none" />
        <path d={`M${a.x} ${a.y} H ${(a.x + b.x) / 2} V ${b.y} H ${b.x}`} stroke="#111" strokeWidth="4" fill="none" strokeLinejoin="round" />
        <g transform={`translate(${a.x} ${a.y})`}><circle r="11" fill="#111" /><circle r="4" fill="#fff" /></g>
        <g transform={`translate(${b.x} ${b.y - 16})`}><path d="M0 16 C -10 4 -10 -10 0 -10 C 10 -10 10 4 0 16 Z" fill="#34D399" stroke="#111" strokeWidth="2" /><circle cy="-2" r="4" fill="#111" /></g>
        {moving && (
          <g transform={`translate(${(a.x + b.x) / 2} ${(a.y + b.y) / 2})`}>
            <circle r="20" fill="#111" stroke="#fff" strokeWidth="3" />
            <path d="M-8 4 a4 4 0 1 0 0.1 0 M8 4 a4 4 0 1 0 0.1 0 M-8 4 L-2 -4 H4 L8 4 M-2 -4 L-4 -8" stroke="#34D399" strokeWidth="2" fill="none" />
          </g>
        )}
      </svg>
    </Card>
  );
}

/** التصميم A19: تفاصيل طلب واحد (الحالة، المسار، الأصناف والمبالغ، مسار الحالات، الأطراف) مع الاسترداد والتواصل. */
export function OrderDetailView({ number }: { number: string }) {
  const t = useTranslations();
  const o = useTranslations("admin.order");
  const locale = useLocale() as "ar" | "en";
  const q = useOrder(number);
  const [refund, setRefund] = useState(false);
  const money = (v: number) => formatMoney(v, locale);
  const time = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", { timeStyle: "short" });
  const ref = orderRef(Number(number));
  const crumbs = (
    <nav aria-label={o("crumbs")} className="flex items-center gap-1 text-label text-muted">
      <Link href="/orders" className="text-link underline underline-offset-4">{t("admin.nav.orders")}</Link>
      <ChevronLeft className="size-3.5 ltr:rotate-180" aria-hidden />
      <span dir="ltr">{ref}</span>
    </nav>
  );

  if (q.isPending) return <Card><LoadingState rows={6} columns={3} /></Card>;
  if (q.isError) return <Card><ErrorState onRetry={() => q.refetch()} error={q.error} /></Card>;
  if (!q.data) return <Card>{crumbs}<EmptyState title={o("notFound", { ref })} /></Card>;
  const d = q.data;
  const late = d.status === "ACCEPTED" && d.estimatedReadyAt && Date.now() - new Date(d.estimatedReadyAt).getTime() > LATE_MS;
  const lateMin = d.estimatedReadyAt ? Math.round((Date.now() - new Date(d.estimatedReadyAt).getTime()) / 60_000) : 0;
  const reached = (s: OrderStatus) => d.history?.find((h) => h.status === s || (s === "PICKED_UP" && h.status === "ASSIGNED" && false));
  const cancelled = d.status === "CANCELLED" || d.status === "REJECTED";
  const steps = cancelled ? [...FLOW.filter((s) => reached(s)), d.status] : FLOW;
  const current = steps.findIndex((s) => !reached(s as OrderStatus));
  const commission = d.commissionBps != null ? Math.round((d.totals.subtotal * d.commissionBps) / 10_000) : null;
  const customerName = d.listed.customerName;
  const storeName = d.listed.storeName;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={o("title", { ref })}
        subtitle={crumbs}
        actions={
          <>
            {d.customerPhone && (
              <a href={`tel:${d.customerPhone}`} className="ms-glass inline-flex min-h-9 items-center gap-2 rounded-full px-5 text-body font-semibold">
                <MessageSquare className="size-[18px]" aria-hidden />{o("contactCustomer")}
              </a>
            )}
            {waitsForDriver(d)
              ? <AssignDriverAction orderId={d.id} onDone={() => void q.refetch()} />
              : <ReassignAction orderId={d.id} status={d.status} onDone={() => void q.refetch()} />}
            <CancelOrderAction orderId={d.id} status={d.status} onDone={() => void q.refetch()} />
            <Button variant="danger" onClick={() => setRefund((v) => !v)} aria-expanded={refund}>
              <Wallet className="size-[18px]" aria-hidden />{o("refund")}
            </Button>
          </>
        }
      />
      <div className="flex flex-wrap items-center gap-2 text-label">
        <Badge tone={ORDER_STATUS_TONE[d.status]}>{t(`orders.status.${d.status}`)}</Badge>
        <Badge tone="neutral" dot={false}>{o("service")}</Badge>
        <Badge tone="neutral" dot={false}>{t(`orders.payment.${d.paymentMethod}`)}</Badge>
        <span className="text-muted">
          {o("created", { time: fmtDate(time, d.createdAt) })}
          {d.estimatedReadyAt && ` · ${o("eta", { time: fmtDate(time, d.estimatedReadyAt) })}`}
        </span>
        {late && <Badge tone="danger">{o("late", { min: formatNumber(lateMin, locale) })}</Badge>}
      </div>
      {refund && <RefundPanel job={{ id: d.id, ref, customerId: d.customerId, order: d }} onClose={() => setRefund(false)} />}
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="flex flex-col gap-5">
          <RouteMap o={d} />
          <Card className="flex flex-col gap-3" role="region" aria-label={o("items")}>
            <CardTitle>{o("items")}</CardTitle>
            <div className="ms-glass-flat overflow-x-auto rounded-card px-1.5 py-1">
              <table className="ms-zebra w-full text-body">
                <thead className="text-caption text-muted">
                  <tr><th className="px-3.5 py-2.5 text-start font-medium">{o("item")}</th><th className="px-3.5 py-2.5 font-medium">{o("qty")}</th><th className="px-3.5 py-2.5 text-start font-medium">{o("price")}</th></tr>
                </thead>
                <tbody>
                  {d.items.map((i) => (
                    <tr key={i.id} className={i.removed ? "text-muted line-through" : ""}>
                      <td className="px-3.5 py-[11px]">
                        <div>{locale === "en" && i.nameEn ? i.nameEn : i.name}</div>
                        {itemOptionsText(i, locale) && <div className="text-caption text-muted">+ {itemOptionsText(i, locale)}</div>}
                        {i.note && <div className="text-caption text-muted">{i.note}</div>}
                      </td>
                      <td className="px-3.5 py-[11px] text-center tabular-nums">{i.quantity}</td>
                      <td className="px-3.5 py-[11px] tabular-nums">{money(i.lineTotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <dl className="grid grid-cols-[1fr_auto] gap-y-2 px-1 text-body">
              <dt>{o("subtotal")}</dt><dd className="tabular-nums">{money(d.totals.subtotal)}</dd>
              <dt>{o("delivery")}</dt><dd className="tabular-nums">{money(d.totals.deliveryFee)}</dd>
              {d.totals.discount > 0 && (<><dt className="text-[var(--ms-mint-700)]">{o("discount", { code: d.offer?.code ?? "" })}</dt><dd className="tabular-nums text-[var(--ms-mint-700)]">− {money(d.totals.discount)}</dd></>)}
              {commission != null && (<><dt>{o("commission", { pct: bpsToPercent(d.commissionBps!) })}</dt><dd className="tabular-nums">{money(commission)}</dd></>)}
              {d.refundedAmount > 0 && (<><dt className="text-danger">{o("refunded")}</dt><dd className="tabular-nums text-danger">− {money(d.refundedAmount)}</dd></>)}
              <dt className="text-body-lg font-bold">{o("total")}</dt><dd className="text-body-lg font-bold tabular-nums">{money(d.totals.total)}</dd>
            </dl>
            {d.note && <p className="rounded-md bg-[#FEF9C3] px-3 py-2 text-label">{o("note", { note: d.note })}</p>}
          </Card>
        </div>
        <div className="flex flex-col gap-5">
          <Card className="flex flex-col gap-3" role="region" aria-label={o("timeline")}>
            <CardTitle>{o("timeline")}</CardTitle>
            <ol className="flex flex-col">
              {steps.map((s, i) => {
                const h = reached(s as OrderStatus);
                const now = i === current;
                const bad = s === "CANCELLED" || s === "REJECTED";
                return (
                  <li key={s} className="relative flex items-center gap-3 pb-4 last:pb-0" aria-current={now ? "step" : undefined}>
                    {i < steps.length - 1 && <span aria-hidden className={`absolute start-[12px] top-7 h-[calc(100%-20px)] w-0.5 ${h ? "bg-[var(--ms-mint-500)]" : "bg-black/10"}`} />}
                    <span aria-hidden className={`grid size-[26px] shrink-0 place-items-center rounded-full border-2 ${bad ? "border-[#DC2626] bg-[#DC2626]" : h ? "border-[var(--ms-mint-500)] bg-[var(--ms-mint-500)]" : now ? "border-[var(--ms-mint-500)] bg-white ring-4 ring-[rgba(52,211,153,.25)]" : "border-black/15 bg-white"}`}>
                      {h && <Check className={`size-3.5 ${bad ? "text-white" : "text-black"}`} />}
                    </span>
                    <span className={`flex-1 text-body ${h || now ? "font-semibold" : "text-muted"}`}>{t(`orders.status.${s}`)}</span>
                    <span className="text-caption text-muted tabular-nums">{h ? fmtDate(time, h.at) : now ? o("now") : ""}</span>
                  </li>
                );
              })}
            </ol>
            {d.cancelReason && <p className="text-caption text-danger">{d.cancelReason}</p>}
          </Card>
          <Card className="flex flex-col gap-1" role="region" aria-label={o("parties")}>
            <CardTitle>{o("parties")}</CardTitle>
            <Party letter="ع" title={customerName ?? <NameCell kind="customer" id={d.customerId} />} sub={[o("customer"), d.customerPhone].filter(Boolean).join(" · ")} href={`/customers/${d.customerId}`} />
            <Party letter="م" title={storeName ?? <NameCell kind="store" id={d.storeId} />} sub={o("store")} />
            {d.driver ? (
              <Party letter="أ" title={d.driver.name ?? d.listed.driverName ?? "—"} sub={[d.driver.vehicle, d.driver.plateNumber, d.driver.phone].filter(Boolean).join(" · ")} href={`/drivers/${d.driver.id}`} />
            ) : (
              <p className="py-3 text-label text-muted">{o("noDriver")}</p>
            )}
          </Card>
          <OrderOffers orderId={d.id} live={!d.driverId && !cancelled} />
          <OrderNotes orderId={d.id} />
        </div>
      </div>
    </div>
  );
}

function Party({ letter, title, sub, href }: { letter: string; title: React.ReactNode; sub: string; href?: string }) {
  const o = useTranslations("admin.order");
  return (
    <div className="flex items-center gap-3 border-b border-black/5 py-3 last:border-0">
      <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-[rgba(52,211,153,.18)] text-body-lg font-bold text-[var(--ms-mint-700)]">{letter}</span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-bold">{title}</span>
        <span className="truncate text-caption text-muted" dir="auto">{sub}</span>
      </span>
      {href && <Link href={href} className="text-label text-link underline underline-offset-4">{o("profile")}</Link>}
    </div>
  );
}
