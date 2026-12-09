"use client";

import { unwrap } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { useRouter } from "@/i18n/navigation";
import { catalogMocks, type MerchantStore } from "@/lib/catalog";

/** المتجر المسودة (قبل ما الإدارة تنشره) يروح لشاشة «متجرك قيد المراجعة». */
export function DraftRedirect({ storeId }: { storeId: string }) {
  const { api, mock } = useApi();
  const router = useRouter();
  const q = useQuery({
    queryKey: ["merchant", "store", storeId, mock],
    queryFn: async (): Promise<MerchantStore> =>
      mock ? catalogMocks.store() : (unwrap(await api.GET("/merchant/stores/{storeId}", { params: { path: { storeId } } })) as unknown as MerchantStore),
  });
  useEffect(() => { if (q.data?.status === "DRAFT") router.replace("/pending"); }, [q.data?.status, router]);
  return null;
}
