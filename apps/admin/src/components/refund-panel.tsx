"use client";

import type { OrderView } from "@masafa/api";
import { Button, Card, CardTitle } from "@masafa/ui";
import { useTranslations } from "next-intl";
import { GoodwillCredit } from "./goodwill-credit";
import { PaymentRefund } from "./payment-refund";

/** استرداد للبطاقة (لو فيه دفعة إلكترونية) وتعويض في المحفظة لمهمة واحدة. */
export function RefundPanel({ job, onClose }: { job: { id: string; ref: string; customerId: string; order?: Pick<OrderView, "paymentId" | "totals" | "refundedAmount"> }; onClose: () => void }) {
  const t = useTranslations();
  const pay = job.order?.paymentId;
  return (
    <Card className="ms-screen-enter flex flex-col gap-2" role="region" aria-label={`${t("admin.goodwill.title")} ${job.ref}`}>
      <div className="flex items-center justify-between gap-2">
        <CardTitle>{t(pay ? "admin.refund.panel" : "admin.goodwill.title")} · <span dir="ltr">{job.ref}</span></CardTitle>
        <Button size="sm" variant="ghost" onClick={onClose}>{t("common.cancel")}</Button>
      </div>
      {pay && job.order && (
        <>
          <h3 className="text-label font-semibold">{t("admin.refund.title")}</h3>
          <p className="text-caption text-muted">{t("admin.refund.hint")}</p>
          <PaymentRefund key={`r-${job.id}`} paymentId={pay} max={job.order.totals.total - (job.order.refundedAmount ?? 0)} onDone={onClose} />
          <h3 className="mt-2 text-label font-semibold">{t("admin.goodwill.title")}</h3>
        </>
      )}
      <p className="text-caption text-muted">{t("admin.goodwill.hint")}</p>
      <GoodwillCredit key={job.id} customerId={job.customerId} referenceId={job.id} onDone={onClose} />
    </Card>
  );
}
