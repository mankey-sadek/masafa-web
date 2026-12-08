"use client";

import { unwrap } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { useQueries } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { catalogMocks, type MerchantStore } from "@/lib/catalog";

const MOCK_NAMES: Record<string, { nameAr: string; nameEn: string }> = {
  "mock-store-2": { nameAr: "بيتزا الحي", nameEn: "Hood Pizza" },
};

/** محوّل المتجر لمن يملك أكثر من متجر. يحفظ الاختيار في كوكي ms_store ويعيد تحميل الصفحة من الخادم. */
export function StoreSwitcher({ storeIds, storeId }: { storeIds: string[]; storeId?: string }) {
  const t = useTranslations("merchant");
  const locale = useLocale();
  const router = useRouter();
  const { api, mock } = useApi();
  const stores = useQueries({
    queries: storeIds.map((id) => ({
      queryKey: ["merchant", "store-name", id, mock],
      queryFn: async (): Promise<Pick<MerchantStore, "nameAr" | "nameEn">> =>
        mock
          ? (MOCK_NAMES[id] ?? (await catalogMocks.store()))
          : (unwrap(await api.GET("/merchant/stores/{storeId}", { params: { path: { storeId: id } } })) as unknown as MerchantStore),
      staleTime: 5 * 60_000,
    })),
  });
  if (storeIds.length < 2) return null;
  const nameOf = (i: number) => {
    const s = stores[i]?.data;
    if (s) return locale === "ar" ? s.nameAr : s.nameEn;
    // لا نعرض المعرّف إلا لو فشل جلب الاسم.
    return stores[i]?.isError ? `…${storeIds[i]!.slice(0, 8)}` : t("switcher.loading");
  };
  return (
    <label className="flex items-center gap-2 text-label font-semibold">
      <span className="hidden sm:inline">{t("switcher.label")}</span>
      <select
        aria-label={t("switcher.label")}
        className="ms-glass-flat min-h-9 min-w-0 max-w-36 truncate rounded-full sm:max-w-48 border-0 px-3 text-label"
        value={storeId}
        onChange={(e) => {
          document.cookie = `ms_store=${encodeURIComponent(e.target.value)}; path=/; max-age=31536000; samesite=lax`;
          router.refresh();
        }}
      >
        {storeIds.map((id, i) => (
          <option key={id} value={id}>
            {nameOf(i)}
          </option>
        ))}
      </select>
    </label>
  );
}
