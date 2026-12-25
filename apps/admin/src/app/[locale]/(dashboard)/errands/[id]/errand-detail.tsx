"use client";

import { unwrap } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, Card, CardTitle, ErrorState, LoadingState, PageHeader } from "@masafa/ui";
import { bpsToPercent, formatMoney, orderRef, fmtDate } from "@masafa/utils";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronLeft, MessageSquare, Receipt } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { NameCell } from "../../reports/reports-view";
import { fetchMockErrand, type ErrandDetail, type ErrandItemView } from "../../orders/mock-orders";

type Tone = "info" | "warning" | "success" | "brand" | "danger" | "neutral";
const FLOW = ["CREATED", "ASSIGNED", "BILL", "IN_TRANSIT", "DELIVERED"] as const;
const ITEM_TONE: Record<ErrandItemView["status"], Tone> = { PENDING: "neutral", BOUGHT: "success", SUBSTITUTE_PROPOSED: "warning", SUBSTITUTED: "info", REMOVED: "danger" };
const BILL_TONE: Record<ErrandDetail["errand"]["billStatus"], Tone> = { NONE: "neutral", PENDING_APPROVAL: "warning", APPROVED: "success", REJECTED: "danger" };
const STATUS_TONE: Record<string, Tone> = { CREATED: "info", ASSIGNED: "brand", PICKED_UP: "brand", IN_TRANSIT: "brand", DELIVERED: "success", CANCELLED: "danger", DELIVERY_FAILED: "warning", RETURNED: "neutral" };

/** التصميم SA01: تفاصيل طلب «اتسوقلي» للإدارة: المنتجات والبدائل، الفاتورة مقابل المتوقع، الرسوم، المسار، والأطراف. */
export function ErrandDetailView({ id }: { id: string }) {
  const t = useTranslations();
  const e = useTranslations("admin.errand");
  const locale = useLocale() as "ar" | "en";
  const { api, mock } = useApi();
  const q = useQuery({
    queryKey: ["admin", "errand", id, mock],
    refetchInterval: 30_000,
    queryFn: async (): Promise<ErrandDetail> =>
      mock ? fetchMockErrand(id) : (unwrap(await api.GET("/parcels/{parcelId}", { params: { path: { parcelId: id } } })) as unknown as ErrandDetail),
  });
  const money = (v: number) => formatMoney(v, locale);
  const time = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", { timeStyle: "short" });

  if (q.isPending) return <Card><LoadingState rows={6} columns={3} /></Card>;
  if (q.isError) return <Card><ErrorState onRetry={() => q.refetch()} error={q.error} /></Card>;
  const d = q.data;
  const x = d.errand;
  const ref = orderRef(d.number);
  const photos = new Map((d.errandPhotos?.items ?? []).map((p) => [p.itemId, p]));
  const kept = x.items.filter((i) => i.status !== "REMOVED");
  // المتوقع بعد الحذف والبدائل، زي حساب الخادم عند رفع الفاتورة.
  const expectedNow = kept.reduce((s, i) => s + (i.status === "SUBSTITUTED" ? (i.substitute?.price ?? 0) : i.expectedPrice * i.quantity), 0);
  const diffPct = x.goodsActual != null && expectedNow > 0 ? Math.round(((x.goodsActual - expectedNow) * 100) / expectedNow) : null;
  const reached = (s: (typeof FLOW)[number]) =>
    s === "BILL" ? (x.billSubmittedAt ? { at: x.billSubmittedAt } : undefined) : d.history?.find((h) => h.status === s || (s === "IN_TRANSIT" && h.status === "PICKED_UP"));
  const cancelled = d.status === "CANCELLED";
  const steps: string[] = cancelled ? [...FLOW.filter((s) => reached(s)), "CANCELLED"] : [...FLOW];
  const current = steps.findIndex((s) => s !== "CANCELLED" && !reached(s as (typeof FLOW)[number]));
  const stepLabel = (s: string) => (s === "BILL" ? e("billStep") : t(`admin.orders.jobStatus.${s}`));
  const crumbs = (
    <nav aria-label={e("crumbs")} className="flex items-center gap-1 text-label text-muted">
      <Link href="/orders" className="text-link underline underline-offset-4">{t("admin.nav.orders")}</Link>
      <ChevronLeft className="size-3.5 ltr:rotate-180" aria-hidden />
      <span dir="ltr">{ref}</span>
    </nav>
  );

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={e("title", { ref })}
        subtitle={crumbs}
        actions={
          d.recipient.phone && (
            <a href={`tel:${d.recipient.phone}`} className="ms-glass inline-flex min-h-9 items-center gap-2 rounded-full px-5 text-body font-semibold">
              <MessageSquare className="size-[18px]" aria-hidden />{t("admin.order.contactCustomer")}
            </a>
          )
        }
      />
      <div className="flex flex-wrap items-center gap-2 text-label">
        <Badge tone={STATUS_TONE[d.status] ?? "neutral"}>{t(`admin.orders.jobStatus.${d.status}`)}</Badge>
        <Badge tone="neutral" dot={false}>{e("service")}</Badge>
        <Badge tone={BILL_TONE[x.billStatus]}>{e(`bill.${x.billStatus}`)}</Badge>
        <span className="text-muted">{t("admin.order.created", { time: fmtDate(time, d.createdAt) })}</span>
      </div>
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="flex flex-col gap-5">
          <Card className="flex flex-col gap-3" role="region" aria-label={e("items")}>
            <div className="flex items-center justify-between">
              <CardTitle>{e("items")}</CardTitle>
              <span className="text-caption text-muted">{e("itemsDone", { done: x.items.filter((i) => i.status !== "PENDING" && i.status !== "SUBSTITUTE_PROPOSED").length, total: x.items.length })}</span>
            </div>
            <div className="ms-glass-flat overflow-x-auto rounded-card px-1.5 py-1">
              <table className="ms-zebra w-full text-body">
                <thead className="text-caption text-muted">
                  <tr>
                    <th className="px-3.5 py-2.5 text-start font-medium">{e("item")}</th>
                    <th className="px-3.5 py-2.5 font-medium">{t("admin.order.qty")}</th>
                    <th className="px-3.5 py-2.5 text-start font-medium">{e("expected")}</th>
                    <th className="px-3.5 py-2.5 text-start font-medium">{e("actual")}</th>
                    <th className="px-3.5 py-2.5 text-start font-medium">{t("orders.status_")}</th>
                  </tr>
                </thead>
                <tbody>
                  {x.items.map((i) => {
                    const ph = photos.get(i.id);
                    return (
                      <tr key={i.id} className={i.status === "REMOVED" ? "text-muted" : ""}>
                        <td className="px-3.5 py-[11px]">
                          <div className="flex items-center gap-2.5">
                            {ph?.photoUrl && (
                              <a href={ph.photoUrl} target="_blank" rel="noreferrer" aria-label={e("photoOf", { name: i.name })}>
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={ph.photoUrl} alt="" className="size-10 rounded-md object-cover" />
                              </a>
                            )}
                            <div className="min-w-0">
                              <div className={i.status === "REMOVED" ? "line-through" : ""}>{i.name}</div>
                              {i.notes && <div className="text-caption text-muted">{i.notes}</div>}
                              {i.substitute && (
                                <div className="text-caption text-[var(--ms-mint-700)]">
                                  {e("substitute", { name: i.substitute.name, price: money(i.substitute.price) })}
                                  {i.substitute.note && ` · ${i.substitute.note}`}
                                  {ph?.substitutePhotoUrl && (
                                    <> · <a href={ph.substitutePhotoUrl} target="_blank" rel="noreferrer" className="underline">{e("photo")}</a></>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-3.5 py-[11px] text-center tabular-nums">{i.quantity}</td>
                        <td className="px-3.5 py-[11px] tabular-nums">{money(i.expectedPrice * i.quantity)}</td>
                        <td className="px-3.5 py-[11px] tabular-nums">{i.actualPrice != null ? money(i.actualPrice) : "—"}</td>
                        <td className="px-3.5 py-[11px]">
                          <Badge tone={ITEM_TONE[i.status]}>{e(`itemStatus.${i.status}`)}</Badge>
                          {i.decidedBy && <div className="mt-0.5 text-caption text-muted">{e(`decidedBy.${i.decidedBy}`)}</div>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {x.note && <p className="rounded-md bg-[#FEF9C3] px-3 py-2 text-label">{t("admin.order.note", { note: x.note })}</p>}
          </Card>
          <Card className="flex flex-col gap-3" role="region" aria-label={e("billTitle")}>
            <CardTitle>{e("billTitle")}</CardTitle>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_220px]">
              <dl className="grid grid-cols-[1fr_auto] content-start gap-y-2 px-1 text-body">
                <dt>{e("goodsExpectedAtOrder")}</dt><dd className="tabular-nums">{money(x.goodsExpected)}</dd>
                <dt>{e("goodsExpectedNow")}</dt><dd className="tabular-nums">{money(expectedNow)}</dd>
                <dt className="font-bold">{e("goodsActual")}</dt>
                <dd className="font-bold tabular-nums">
                  {x.goodsActual != null ? money(x.goodsActual) : "—"}
                  {diffPct != null && diffPct !== 0 && (
                    <span className={`ms-2 text-caption ${diffPct > (x.approvalThresholdBps ?? 2000) / 100 ? "text-danger" : "text-muted"}`} dir="ltr">
                      {diffPct > 0 ? "+" : ""}{diffPct}%
                    </span>
                  )}
                </dd>
                <dt>{e("deliveryFee")}</dt><dd className="tabular-nums">{money(x.deliveryFee)}</dd>
                <dt>{e("shoppingFee")}</dt><dd className="tabular-nums">{money(x.shoppingFee)}</dd>
                {!!d.serviceFee && <><dt>{e("platformFee")}</dt><dd className="tabular-nums">{money(d.serviceFee)}</dd></>}
                <dt className="text-body-lg font-bold">{e("totalToPay")}</dt><dd className="text-body-lg font-bold tabular-nums">{money(x.totalToPay)}</dd>
                <dt className="text-caption text-muted">{e("rules")}</dt>
                <dd className="text-caption text-muted">
                  {e("rulesValue", { cap: money(x.goodsCap ?? 200000), pct: bpsToPercent(x.approvalThresholdBps ?? 2000) })}
                </dd>
              </dl>
              <div className="flex flex-col gap-2">
                {d.errandPhotos?.receiptPhotoUrl ? (
                  <a href={d.errandPhotos.receiptPhotoUrl} target="_blank" rel="noreferrer" aria-label={e("receipt")}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={d.errandPhotos.receiptPhotoUrl} alt={e("receipt")} className="aspect-[3/4] w-full rounded-md object-cover" />
                  </a>
                ) : (
                  <div className="grid aspect-[3/4] w-full place-items-center rounded-md bg-black/5 text-muted">
                    <span className="flex flex-col items-center gap-1 text-caption"><Receipt className="size-6" aria-hidden />{e("noReceipt")}</span>
                  </div>
                )}
                {x.billSubmittedAt && <span className="text-caption text-muted">{e("billAt", { time: fmtDate(time, x.billSubmittedAt) })}</span>}
              </div>
            </div>
          </Card>
        </div>
        <div className="flex flex-col gap-5">
          <Card className="flex flex-col gap-3" role="region" aria-label={t("admin.order.timeline")}>
            <CardTitle>{t("admin.order.timeline")}</CardTitle>
            <ol className="flex flex-col">
              {steps.map((s, i) => {
                const h = s === "CANCELLED" ? d.history?.find((y) => y.status === "CANCELLED") : reached(s as (typeof FLOW)[number]);
                const now = i === current;
                const bad = s === "CANCELLED";
                return (
                  <li key={s} className="relative flex items-center gap-3 pb-4 last:pb-0" aria-current={now ? "step" : undefined}>
                    {i < steps.length - 1 && <span aria-hidden className={`absolute start-[12px] top-7 h-[calc(100%-20px)] w-0.5 ${h ? "bg-[var(--ms-mint-500)]" : "bg-black/10"}`} />}
                    <span aria-hidden className={`grid size-[26px] shrink-0 place-items-center rounded-full border-2 ${bad ? "border-[#DC2626] bg-[#DC2626]" : h ? "border-[var(--ms-mint-500)] bg-[var(--ms-mint-500)]" : now ? "border-[var(--ms-mint-500)] bg-white ring-4 ring-[rgba(52,211,153,.25)]" : "border-black/15 bg-white"}`}>
                      {h && <Check className={`size-3.5 ${bad ? "text-white" : "text-black"}`} />}
                    </span>
                    <span className={`flex-1 text-body ${h || now ? "font-semibold" : "text-muted"}`}>{stepLabel(s)}</span>
                    <span className="text-caption text-muted tabular-nums">{h ? fmtDate(time, h.at) : now ? t("admin.order.now") : ""}</span>
                  </li>
                );
              })}
            </ol>
            {d.cancelReason && <p className="text-caption text-danger">{e.has(`cancel.${d.cancelReason}`) ? e(`cancel.${d.cancelReason}`) : d.cancelReason}</p>}
          </Card>
          <Card className="flex flex-col gap-1" role="region" aria-label={t("admin.order.parties")}>
            <CardTitle>{t("admin.order.parties")}</CardTitle>
            <Party letter="ع" title={d.recipient.name || <NameCell kind="customer" id={d.senderId} />} sub={[t("admin.order.customer"), d.recipient.phone].filter(Boolean).join(" · ")} href={`/customers/${d.senderId}`} />
            <Party letter="م" title={x.storeName ?? e("nearestStore")} sub={x.storeLocation ? e("storePinned") : e("storeFree")} />
            {d.driver ? (
              <Party letter="أ" title={d.driver.name ?? "—"} sub={[d.driver.vehicle, d.driver.plateNumber, d.driver.phone].filter(Boolean).join(" · ")} href={`/drivers/${d.driver.id}`} />
            ) : (
              <p className="py-3 text-label text-muted">{t("admin.order.noDriver")}</p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

function Party({ letter, title, sub, href }: { letter: string; title: React.ReactNode; sub: string; href?: string }) {
  const t = useTranslations("admin.order");
  return (
    <div className="flex items-center gap-3 border-b border-black/5 py-3 last:border-0">
      <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-[rgba(52,211,153,.18)] text-body-lg font-bold text-[var(--ms-mint-700)]">{letter}</span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-bold">{title}</span>
        <span className="truncate text-caption text-muted" dir="auto">{sub}</span>
      </span>
      {href && <Link href={href} className="text-label text-link underline underline-offset-4">{t("profile")}</Link>}
    </div>
  );
}
