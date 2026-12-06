"use client";

import { Badge, Button, Card, EmptyState } from "@masafa/ui";
import { formatMoney } from "@masafa/utils";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { useNewOrderAlert } from "@/lib/use-new-order-alert";

type Status = "new" | "preparing" | "ready" | "pickedUp";

interface StoreOrder {
  id: string;
  code: string;
  items: string;
  totalPiasters: number;
  status: Status;
  prepMinutes?: number;
}

// بيانات تجريبية؛ تُستبدل بـ GET /merchant/orders + تحديثات WebSocket في المرحلة 3
const initial: StoreOrder[] = [
  { id: "1", code: "MS-20431", items: "2× شاورما فراخ، 1× بطاطس", totalPiasters: 18500, status: "new" },
  { id: "2", code: "MS-20428", items: "1× وجبة عائلية", totalPiasters: 42000, status: "preparing", prepMinutes: 20 },
  { id: "3", code: "MS-20425", items: "3× عصير مانجو", totalPiasters: 9000, status: "ready", prepMinutes: 10 },
];

const columns: { status: Status; tone: "info" | "warning" | "success" | "neutral" }[] = [
  { status: "new", tone: "info" },
  { status: "preparing", tone: "warning" },
  { status: "ready", tone: "success" },
  { status: "pickedUp", tone: "neutral" },
];

const prepOptions = [10, 15, 20, 30, 45];

export function OrdersBoard() {
  const t = useTranslations("merchant.orders");
  const c = useTranslations("common");
  const locale = useLocale() as "ar" | "en";
  const [orders, setOrders] = useState(initial);
  const [prep, setPrep] = useState<Record<string, number>>({});
  const alert = useNewOrderAlert();

  const update = (id: string, patch: Partial<StoreOrder>) => setOrders((os) => os.map((o) => (o.id === id ? { ...o, ...patch } : o)));

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Button variant="outline" size="sm" onClick={async () => { await alert.unlock(); alert.play(); }}>
          🔔 {locale === "ar" ? "تفعيل تنبيه الطلبات" : "Enable order alerts"}
        </Button>
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {columns.map((col) => {
          const list = orders.filter((o) => o.status === col.status);
          return (
            <section key={col.status} className="flex flex-col gap-3" aria-labelledby={`col-${col.status}`}>
              <h2 id={`col-${col.status}`} className="flex items-center gap-2 font-semibold">
                {t(col.status)} <Badge tone={col.tone}>{list.length}</Badge>
              </h2>
              {list.length === 0 && <EmptyState title={c("empty")} />}
              {list.map((o) => (
                <Card key={o.id} className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold" dir="ltr">{o.code}</span>
                    <span className="tabular-nums font-semibold">{formatMoney(o.totalPiasters, locale)}</span>
                  </div>
                  <p className="text-sm text-muted">{o.items}</p>
                  {o.status === "new" && (
                    <>
                      <label className="flex flex-col gap-1 text-sm">
                        {t("prepTime")}
                        <select
                          className="min-h-touch rounded-md border border-border bg-surface px-2"
                          value={prep[o.id] ?? 15}
                          onChange={(e) => setPrep((p) => ({ ...p, [o.id]: Number(e.target.value) }))}
                        >
                          {prepOptions.map((m) => (
                            <option key={m} value={m}>{m}</option>
                          ))}
                        </select>
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <Button onClick={() => update(o.id, { status: "preparing", prepMinutes: prep[o.id] ?? 15 })}>{t("accept")}</Button>
                        <Button variant="outline" onClick={() => setOrders((os) => os.filter((x) => x.id !== o.id))}>{t("reject")}</Button>
                      </div>
                    </>
                  )}
                  {o.status === "preparing" && (
                    <Button variant="brand" onClick={() => update(o.id, { status: "ready" })}>{t("ready")}</Button>
                  )}
                </Card>
              ))}
            </section>
          );
        })}
      </div>
    </div>
  );
}
