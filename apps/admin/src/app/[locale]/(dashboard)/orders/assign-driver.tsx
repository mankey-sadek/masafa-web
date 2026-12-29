"use client";

import { ApiError, unwrap } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, Button, CardTitle, useToast } from "@masafa/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { UserPlus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { useNumberFormat } from "@/lib/labels";
import { dispatchMocks, type AssignableDriver } from "../dispatch/mock-dispatch";

/** الطلب مستني مندوب: اتقبل أو جاهز ولسه ماحدش خده. */
export const waitsForDriver = (o: { status: string; driverId?: string | null }) => !o.driverId && (o.status === "ACCEPTED" || o.status === "READY");

/**
 * تعيين مندوب يدوي لطلب ماحدش قبله (محمود 2026-12-29). المندوب مابيتسألش: الطلب بيتفتح عنده على طول.
 * الطلب بيبقى ASSIGNED بعد ثواني (حدث)، فبنحدّث الشاشة دلوقتي وبعد 3 ثواني.
 */
export function AssignDriverAction({ orderId, onDone }: { orderId: string; onDone?: () => void }) {
  const t = useTranslations("admin.assign");
  const { num } = useNumberFormat(useLocale());
  const { api, mock } = useApi();
  const qc = useQueryClient();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  // <dialog> الأصلي: فوق كل الكروت، والـ Esc والتركيز من المتصفح.
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (open) dialog.current?.showModal(); }, [open]);
  const drivers = useQuery({
    queryKey: ["admin", "assignable-drivers", orderId, mock],
    enabled: open,
    retry: false,
    refetchInterval: 15_000,
    queryFn: async (): Promise<AssignableDriver[]> =>
      (mock ? await dispatchMocks.assignable() : unwrap(await api.GET("/admin/orders/{orderId}/drivers", { params: { path: { orderId } } }))).items,
  });
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["admin", "alerts", "stalled"] });
    onDone?.();
  };
  const go = useMutation({
    mutationFn: async (driverId: string) => {
      if (mock) await dispatchMocks.assign(orderId, driverId);
      else unwrap(await api.POST("/admin/orders/{orderId}/assign", { params: { path: { orderId } }, body: { driverId } }));
    },
    onSuccess: () => {
      setOpen(false);
      toast({ message: t("done") });
      refresh();
      setTimeout(refresh, 3000);
    },
    onError: () => void drivers.refetch(),
  });
  const why = (e: unknown) => {
    const code = e instanceof ApiError ? e.code : "";
    return code === "DRIVER_UNAVAILABLE" ? t("driverUnavailable") : code === "ORDER_NOT_WAITING" ? t("notSearching") : code === "INVALID_ORDER_STATE" ? t("alreadyTaken") : t("failed");
  };
  return (
    <>
      <Button onClick={() => { go.reset(); setOpen(true); }} aria-haspopup="dialog">
        <UserPlus className="size-[18px]" aria-hidden />{t("action")}
      </Button>
      {open && (
        <dialog
          ref={dialog}
          aria-label={t("action")}
          onClose={() => setOpen(false)}
          onClick={(e) => { if (e.target === dialog.current) setOpen(false); }}
          className="m-auto w-[min(420px,calc(100vw-2rem))] rounded-card bg-white p-0 text-text shadow-lg backdrop:bg-black/40"
        >
          <div className="flex flex-col gap-3 p-5">
          <div className="flex items-center justify-between gap-3">
            <CardTitle>{t("action")}</CardTitle>
            <Button variant="ghost" onClick={() => setOpen(false)}>{t("close")}</Button>
          </div>
          <p className="text-label text-muted">{t("hint")}</p>
          {go.isError && <p role="alert" className="text-caption text-danger">{why(go.error)}</p>}
          {drivers.isPending ? <p className="text-label text-muted">…</p> : drivers.isError ? (
            <p role="alert" className="text-caption text-danger">{why(drivers.error)}</p>
          ) : drivers.data.length === 0 ? <p className="text-label text-muted">{t("empty")}</p> : (
            <ul className="flex max-h-72 flex-col overflow-y-auto">
              {drivers.data.map((d) => {
                const name = d.driverName ?? d.driverId.slice(0, 8);
                return (
                  <li key={d.driverId} className="flex items-center gap-3 border-b border-border py-2 last:border-0">
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="flex items-center gap-2 font-semibold">{name}{d.refused && <Badge tone="danger">{t("refused")}</Badge>}</span>
                      <span className="text-caption text-muted">
                        {[t("away", { km: num(d.distanceM / 1000), min: num(Math.max(1, Math.round(d.arrivalS / 60))) }), d.stack && t(`stack.${d.stack}`)].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    <Button variant="outline" disabled={go.isPending} aria-label={t("pickName", { name })} onClick={() => go.mutate(d.driverId)}>{t("pick")}</Button>
                  </li>
                );
              })}
            </ul>
          )}
          </div>
        </dialog>
      )}
    </>
  );
}
