"use client";

import { ApiError, unwrap } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, Button, Card, CardTitle, ErrorState, Input, LoadingState, PageHeader, useToast } from "@masafa/ui";
import { fmtDate, formatMoney, orderRef } from "@masafa/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronLeft, MessageSquare, Receipt } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Link } from "@/i18n/navigation";
import { NameCell } from "../../reports/reports-view";
import { fetchMockBill, mockResolveBill, type BillDetail, type BillOutcome } from "../../orders/mock-orders";

type Tone = "info" | "warning" | "success" | "brand" | "danger" | "neutral";
const STATUS_TONE: Record<string, Tone> = { CREATED: "info", ASSIGNED: "brand", PICKED_UP: "brand", IN_TRANSIT: "brand", DELIVERED: "success", CANCELLED: "danger", DELIVERY_FAILED: "warning", RETURNED: "neutral" };
const SETTLEMENT_TONE: Record<BillDetail["bill"]["settlement"], Tone> = { NONE: "neutral", AWAITING: "warning", DISPUTED: "danger", PAID: "success", REFUNDED: "info" };

/** طلب «ادفعلي» للإدارة: بيانات الفاتورة، المبالغ والإيصال، المسار، وقرار بلاغ العميل. */
export function BillDetailView({ id }: { id: string }) {
  const t = useTranslations();
  const b = useTranslations("admin.bill");
  const locale = useLocale() as "ar" | "en";
  const { api, mock } = useApi();
  const q = useQuery({
    queryKey: ["admin", "bill", id, mock],
    refetchInterval: 30_000,
    queryFn: async (): Promise<BillDetail> =>
      mock ? fetchMockBill(id) : (unwrap(await api.GET("/parcels/{parcelId}", { params: { path: { parcelId: id } } })) as unknown as BillDetail),
  });
  const money = (v: number) => formatMoney(v, locale);
  const time = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", { timeStyle: "short" });

  if (q.isPending) return <Card><LoadingState rows={6} columns={3} /></Card>;
  if (q.isError) return <Card><ErrorState onRetry={() => q.refetch()} error={q.error} /></Card>;
  const d = q.data;
  const x = d.bill;
  const ref = orderRef(d.number);
  const wallet = d.paymentMethod === "WALLET";
  const at = (s: string) => d.history?.find((h) => h.status === s)?.at;
  // المحفظة تنتهي بتأكيد العميل بعد الإيصال، والنقدي بتسليم الإيصال وتحصيل المبلغ.
  const flow: { key: string; label: string; at?: string | null }[] = [
    { key: "CREATED", label: t("admin.orders.jobStatus.CREATED"), at: at("CREATED") ?? d.createdAt },
    { key: "ASSIGNED", label: t("admin.orders.jobStatus.ASSIGNED"), at: at("ASSIGNED") },
    { key: "PAID", label: b("paidStep"), at: x.paidAt },
    wallet
      ? { key: "SETTLED", label: x.settlement === "NONE" || x.settlement === "AWAITING" ? b("settledStep") : b(`settlement.${x.settlement}`), at: x.settledAt }
      : { key: "DELIVERED", label: t("admin.orders.jobStatus.DELIVERED"), at: at("DELIVERED") },
  ];
  const steps = d.status === "CANCELLED" ? [...flow.filter((s) => s.at), { key: "CANCELLED", label: t("admin.orders.jobStatus.CANCELLED"), at: at("CANCELLED") }] : flow;
  const current = steps.findIndex((s) => s.key !== "CANCELLED" && !s.at);
  const cancelText = (r: string) => (b.has(`cancel.${r}`) ? b(`cancel.${r}`) : t.has(`admin.errand.cancel.${r}`) ? t(`admin.errand.cancel.${r}`) : r);
  const crumbs = (
    <nav aria-label={b("crumbs")} className="flex items-center gap-1 text-label text-muted">
      <Link href="/orders" className="text-link underline underline-offset-4">{t("admin.nav.orders")}</Link>
      <ChevronLeft className="size-3.5 ltr:rotate-180" aria-hidden />
      <span dir="ltr">{ref}</span>
    </nav>
  );

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={b("title", { ref })}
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
        <Badge tone="neutral" dot={false}>{b("service")}</Badge>
        <Badge tone="neutral" dot={false}>{b(`method.${d.paymentMethod}`)}</Badge>
        {x.settlement !== "NONE" && <Badge tone={SETTLEMENT_TONE[x.settlement]}>{b(`settlement.${x.settlement}`)}</Badge>}
        <span className="text-muted">{t("admin.order.created", { time: fmtDate(time, d.createdAt) })}</span>
      </div>
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="flex flex-col gap-5">
          {x.disputeNote && <Dispute d={d} />}
          <Card className="flex flex-col gap-3" role="region" aria-label={b("details")}>
            <CardTitle>{b("details")}</CardTitle>
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 px-1 text-body">
              <dt className="text-muted">{b("type")}</dt><dd>{b(`types.${x.type}`)}</dd>
              <dt className="text-muted">{b("provider")}</dt><dd>{x.provider}</dd>
              <dt className="text-muted">{b("account")}</dt><dd className="font-bold tabular-nums"><bdi dir="ltr">{x.accountNumber}</bdi></dd>
              {x.note && <><dt className="text-muted">{b("note")}</dt><dd>{x.note}</dd></>}
              {d.billPhotos?.billPhotoUrl && (
                <><dt className="text-muted">{b("billPhoto")}</dt><dd><a href={d.billPhotos.billPhotoUrl} target="_blank" rel="noreferrer" className="text-link underline underline-offset-4">{b("openBillPhoto")}</a></dd></>
              )}
            </dl>
          </Card>
          <Card className="flex flex-col gap-3" role="region" aria-label={b("money")}>
            <CardTitle>{b("money")}</CardTitle>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_220px]">
              <dl className="grid grid-cols-[1fr_auto] content-start gap-y-2 px-1 text-body">
                <dt>{b("amount")}</dt><dd className="tabular-nums">{money(x.amount)}</dd>
                {x.approvalStatus === "PENDING_APPROVAL" && x.requestedAmount != null && (
                  <><dt className="text-danger">{b("requested")}</dt><dd className="text-danger tabular-nums">{money(x.requestedAmount)}</dd></>
                )}
                <dt>{b("paid")}</dt><dd className="tabular-nums">{x.paidAmount != null ? money(x.paidAmount) : "—"}</dd>
                <dt>{b("fee")}</dt><dd className="tabular-nums">{money(d.fee - x.deliveryFee - (d.serviceFee ?? 0))}</dd>
                {!!d.serviceFee && <><dt>{b("platformFee")}</dt><dd className="tabular-nums">{money(d.serviceFee)}</dd></>}
                {x.deliveryFee > 0 && <><dt>{x.deliveryFeeFinal === false ? b("deliveryFeeUpTo", { max: money(x.deliveryFeeMax ?? x.deliveryFee) }) : b("deliveryFee")}</dt><dd className="tabular-nums">{money(x.deliveryFee)}</dd></>}
                <dt className="text-body-lg font-bold">{b(wallet ? "heldTotal" : "cashTotal")}</dt>
                <dd className="text-body-lg font-bold tabular-nums">{money(x.total)}</dd>
              </dl>
              <div className="flex flex-col gap-2">
                {d.billPhotos?.receiptPhotoUrl ? (
                  <a href={d.billPhotos.receiptPhotoUrl} target="_blank" rel="noreferrer" aria-label={b("receipt")}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={d.billPhotos.receiptPhotoUrl} alt={b("receipt")} className="aspect-[3/4] w-full rounded-md object-cover" />
                  </a>
                ) : (
                  <div className="grid aspect-[3/4] w-full place-items-center rounded-md bg-black/5 text-muted">
                    <span className="flex flex-col items-center gap-1 text-caption"><Receipt className="size-6" aria-hidden />{b("noReceipt")}</span>
                  </div>
                )}
                {x.paidAt && <span className="text-caption text-muted">{b("paidAt", { time: fmtDate(time, x.paidAt) })}</span>}
              </div>
            </div>
          </Card>
        </div>
        <div className="flex flex-col gap-5">
          <Card className="flex flex-col gap-3" role="region" aria-label={t("admin.order.timeline")}>
            <CardTitle>{t("admin.order.timeline")}</CardTitle>
            <ol className="flex flex-col">
              {steps.map((s, i) => {
                const now = i === current;
                const bad = s.key === "CANCELLED";
                return (
                  <li key={s.key} className="relative flex items-center gap-3 pb-4 last:pb-0" aria-current={now ? "step" : undefined}>
                    {i < steps.length - 1 && <span aria-hidden className={`absolute start-[12px] top-7 h-[calc(100%-20px)] w-0.5 ${s.at ? "bg-[var(--ms-mint-500)]" : "bg-black/10"}`} />}
                    <span aria-hidden className={`grid size-[26px] shrink-0 place-items-center rounded-full border-2 ${bad ? "border-danger bg-danger" : s.at ? "border-[var(--ms-mint-500)] bg-[var(--ms-mint-500)]" : now ? "border-[var(--ms-mint-500)] bg-white ring-4 ring-[rgba(52,211,153,.25)]" : "border-black/15 bg-white"}`}>
                      {(s.at || bad) && <Check className={`size-3.5 ${bad ? "text-white" : "text-black"}`} />}
                    </span>
                    <span className={`flex-1 text-body ${s.at || now ? "font-semibold" : "text-muted"}`}>{s.label}</span>
                    <span className="text-caption text-muted tabular-nums">{s.at ? fmtDate(time, s.at) : now ? t("admin.order.now") : ""}</span>
                  </li>
                );
              })}
            </ol>
            {d.cancelReason && <p className="text-caption text-danger">{cancelText(d.cancelReason)}</p>}
            {x.unpayableNote && <p className="text-caption text-muted">{x.unpayableNote}</p>}
          </Card>
          <Card className="flex flex-col gap-1" role="region" aria-label={t("admin.order.parties")}>
            <CardTitle>{t("admin.order.parties")}</CardTitle>
            <Party letter="ع" title={d.recipient.name || <NameCell kind="customer" id={d.senderId} />} sub={[t("admin.order.customer"), d.recipient.phone].filter(Boolean).join(" · ")} href={`/customers/${d.senderId}`} />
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

/** بلاغ العميل عن الإيصال: المبلغ محجوز حتى يختار الأدمن (POST /admin/parcels/{id}/bill-resolution)، بخطوة تأكيد. */
function Dispute({ d }: { d: BillDetail }) {
  const b = useTranslations("admin.bill");
  const c = useTranslations("common");
  const locale = useLocale() as "ar" | "en";
  const { api, mock } = useApi();
  const toast = useToast();
  const qc = useQueryClient();
  const [note, setNote] = useState("");
  const [outcome, setOutcome] = useState<BillOutcome>();
  const [error, setError] = useState<string>();
  const x = d.bill;
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["admin", "bill", d.id] });
    void qc.invalidateQueries({ queryKey: ["admin", "jobs"] });
  };
  const go = useMutation({
    mutationFn: async (o: BillOutcome) => {
      const body = { outcome: o, note: note.trim() };
      if (mock) await mockResolveBill(d.id, body);
      else unwrap(await api.POST("/admin/parcels/{billId}/bill-resolution", { params: { path: { billId: d.id } }, body }));
    },
    onSuccess: (_, o) => {
      toast({ message: b(o === "REFUND" ? "doneRefund" : "donePay") });
      refresh();
    },
    onError: (e) => {
      setOutcome(undefined);
      setError(e instanceof ApiError && e.status === 403 ? b("forbidden") : c("error"));
      // 409: أدمن آخر سبق بالقرار، فنعرض الحالة الجديدة.
      if (e instanceof ApiError && e.status === 409) refresh();
    },
  });
  const choose = (o: BillOutcome) => {
    if (!note.trim()) return setError(b("noteRequired"));
    setError(undefined);
    setOutcome(o);
  };
  const open = x.settlement === "DISPUTED";
  return (
    <Card className="flex flex-col gap-3" role="region" aria-label={b("dispute")}>
      <CardTitle>{b("dispute")}</CardTitle>
      <p className="text-body font-semibold">{x.disputeNote}</p>
      {!open && x.resolutionNote && <p className="text-label text-muted">{b("resolved")}: {x.resolutionNote}</p>}
      {open && !outcome && (
        <>
          <p className="text-label text-muted">{b("disputeHint")}</p>
          <Input label={b("decisionNote")} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
          {error && <p role="alert" className="text-caption text-danger">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => choose("PAY_COURIER")}>{b("payCourier")}</Button>
            <Button variant="outline" onClick={() => choose("REFUND")}>{b("refund")}</Button>
          </div>
        </>
      )}
      {open && outcome && (
        <>
          <p className="text-body">{b(outcome === "REFUND" ? "confirmRefund" : "confirmPay", { amount: formatMoney(outcome === "REFUND" ? x.total : (x.paidAmount ?? x.amount), locale) })}</p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => go.mutate(outcome)} disabled={go.isPending}>{b("confirm")}</Button>
            <Button variant="ghost" onClick={() => setOutcome(undefined)} disabled={go.isPending}>{b("back")}</Button>
          </div>
        </>
      )}
    </Card>
  );
}

function Party({ letter, title, sub, href }: { letter: string; title: React.ReactNode; sub: string; href: string }) {
  const t = useTranslations("admin.order");
  return (
    <div className="flex items-center gap-3 border-b border-black/5 py-3 last:border-0">
      <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-[rgba(52,211,153,.18)] text-body-lg font-bold text-[var(--ms-mint-700)]">{letter}</span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-bold">{title}</span>
        <span className="truncate text-caption text-muted" dir="auto">{sub}</span>
      </span>
      <Link href={href} className="text-label text-link underline underline-offset-4">{t("profile")}</Link>
    </div>
  );
}
