"use client";

import { unwrap } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Button, LoadingState } from "@masafa/ui";
import { useQuery } from "@tanstack/react-query";
import { Check, Clock } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { Link, useRouter } from "@/i18n/navigation";
import { catalogMocks, type MerchantStore } from "@/lib/catalog";

const STEPS = ["received", "review", "menu", "live"] as const;

export function PendingView({ storeId }: { storeId: string }) {
  const t = useTranslations("merchant.pending");
  const c = useTranslations("common");
  const router = useRouter();
  const { api, mock } = useApi();
  const q = useQuery({
    queryKey: ["merchant", "store", storeId, mock],
    queryFn: async (): Promise<MerchantStore> =>
      mock ? catalogMocks.store() : (unwrap(await api.GET("/merchant/stores/{storeId}", { params: { path: { storeId } } })) as unknown as MerchantStore),
    refetchInterval: 60_000,
  });
  // لما الإدارة تنشر المتجر نرجع للوحة الطلبات
  useEffect(() => { if (q.data && q.data.status !== "DRAFT") router.replace("/"); }, [q.data, router]);
  if (!q.data) return <LoadingState label={c("loading")} />;
  const current = 1;
  return (
    <div className="flex flex-col gap-5">
      <span className="grid size-[72px] place-items-center self-start rounded-full bg-[#FEF3C7] text-[#B45309]"><Clock className="size-7" aria-hidden /></span>
      <div className="flex flex-col gap-2">
        <h1 className="text-[26px] font-bold">{t("title")}</h1>
        <p className="text-[14px] leading-7 text-muted">{t("body", { store: q.data.nameAr })}</p>
      </div>
      <ol className="ms-glass flex flex-col gap-0 rounded-[18px] p-4" aria-label={t("steps")}>
        {STEPS.map((s, i) => {
          const done = i < current;
          const now = i === current;
          return (
            <li key={s} className="relative flex items-center gap-3 pb-4 last:pb-0" aria-current={now ? "step" : undefined}>
              {i < STEPS.length - 1 && <span aria-hidden className={`absolute start-[12px] top-7 h-[calc(100%-20px)] w-0.5 ${done ? "bg-[var(--ms-mint-500)]" : "bg-black/10"}`} />}
              <span aria-hidden className={`grid size-[26px] shrink-0 place-items-center rounded-full border-2 ${done ? "border-[var(--ms-mint-500)] bg-[var(--ms-mint-500)]" : now ? "border-[var(--ms-mint-500)] bg-white" : "border-black/15 bg-white"}`}>
                {done && <Check className="size-3.5 text-black" />}
              </span>
              <span className={`flex-1 text-[14px] ${done || now ? "font-semibold" : "text-muted"}`}>{t(`step.${s}`)}</span>
              {now && <span className="text-caption text-muted">{t("inProgress")}</span>}
            </li>
          );
        })}
      </ol>
      <div className="flex flex-col items-center gap-2">
        <Link href="/menu" className="font-semibold text-link underline underline-offset-4">{t("prepareMenu")}</Link>
        <Button
          variant="link"
          onClick={async () => {
            await fetch("/api/session/logout", { method: "POST" }).catch(() => undefined);
            router.replace("/login");
            router.refresh();
          }}
        >
          {c("logout")}
        </Button>
      </div>
    </div>
  );
}
