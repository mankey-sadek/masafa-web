"use client";

import { PageHeader, Segmented } from "@masafa/ui";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { DeliveryFees } from "./delivery-fees";
import { ParcelRates } from "./parcel-rates";
import { PeakWindows } from "./peak-windows";
import { RideFareRules } from "./ride-fare-rules";

type Tab = "rides" | "delivery" | "parcels";

/** التسعير (التصميم 18): تبويبات المشاوير / توصيل الطلبات / الطرود. */
export function PricingView() {
  const t = useTranslations();
  const [tab, setTab] = useState<Tab>("rides");
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("admin.nav.pricing")}
        subtitle={t("admin.pricing.subtitle")}
        actions={
          <Segmented
            label={t("admin.pricing.tabs")}
            value={tab}
            onChange={setTab}
            options={(["rides", "delivery", "parcels"] as const).map((v) => ({ value: v, label: t(`admin.pricing.tab.${v}`) }))}
          />
        }
      />
      {tab === "rides" && (
        <>
          <RideFareRules />
          <PeakWindows />
        </>
      )}
      {tab === "delivery" && <DeliveryFees />}
      {tab === "parcels" && <ParcelRates />}
    </div>
  );
}
