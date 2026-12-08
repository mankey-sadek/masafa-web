"use client";

import { unwrap, type ParcelRate, type ParcelSize } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Button, Card, CardTitle, ErrorState, Input, LoadingState } from "@masafa/ui";
import { parsePounds } from "@masafa/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { adminMocks } from "@/lib/mocks";

const SIZES: ParcelSize[] = ["SMALL", "MEDIUM", "LARGE"];
const FIELDS = ["baseFee", "perKm", "minimumFee"] as const;

const toPounds = (p?: number) => (p == null ? "" : String(p / 100));

function RateCard({ size, rate }: { size: ParcelSize; rate?: ParcelRate }) {
  const t = useTranslations();
  const { api, mock } = useApi();
  const qc = useQueryClient();
  const [values, setValues] = useState(() => ({ baseFee: toPounds(rate?.baseFee), perKm: toPounds(rate?.perKm), minimumFee: toPounds(rate?.minimumFee) }));
  const [error, setError] = useState<string>();

  const save = useMutation({
    mutationFn: async (body: { baseFee: number; perKm: number; minimumFee: number }) =>
      mock ? adminMocks.setParcelRate(size, body) : unwrap(await api.PUT("/admin/parcel-rates/{size}", { params: { path: { size } }, body })),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "parcel-rates"] }),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = FIELDS.map((f) => parsePounds(values[f]));
    if (parsed.some((v) => v === null || v < 0)) return setError(t("common.error"));
    setError(undefined);
    const [baseFee, perKm, minimumFee] = parsed as number[];
    save.mutate({ baseFee: baseFee!, perKm: perKm!, minimumFee: minimumFee! });
  };

  return (
    <Card>
      <form onSubmit={submit} className="flex flex-col gap-3" noValidate aria-label={t(`parcelSize.${size}`)}>
        <CardTitle>{t(`parcelSize.${size}`)}</CardTitle>
        {FIELDS.map((f) => (
          <Input
            key={f}
            label={`${t(`admin.pricing.${f}`)} (${t("common.egp")})`}
            inputMode="decimal"
            dir="ltr"
            value={values[f]}
            onChange={(e) => setValues((s) => ({ ...s, [f]: e.target.value }))}
          />
        ))}
        {(error || save.isError) && <p role="alert" className="text-label text-danger">{error ?? t("common.error")}</p>}
        {save.isSuccess && <p role="status" className="text-label text-success">{t("common.saved")}</p>}
        <Button type="submit" variant="outline" disabled={save.isPending}>{t("common.save")}</Button>
      </form>
    </Card>
  );
}

export function ParcelRates() {
  const t = useTranslations();
  const { api, mock } = useApi();
  const rates = useQuery({
    queryKey: ["admin", "parcel-rates", mock],
    queryFn: async (): Promise<ParcelRate[]> => (mock ? adminMocks.parcelRates() : (unwrap(await api.GET("/admin/parcel-rates")) as unknown as ParcelRate[])),
  });

  return (
    <section className="flex flex-col gap-4" aria-labelledby="parcel-pricing">
      <div>
        <h2 id="parcel-pricing" className="text-h2 font-bold">{t("admin.pricing.parcels")}</h2>
        <p className="text-label text-muted">{t("admin.pricing.parcelsHint")}</p>
      </div>
      {rates.isPending ? (
        <LoadingState label={t("common.loading")} />
      ) : rates.isError ? (
        <ErrorState title={t("common.error")} retryLabel={t("common.retry")} onRetry={() => rates.refetch()} error={rates.error} />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {SIZES.map((s) => (
            <RateCard key={s} size={s} rate={rates.data.find((r) => r.size === s)} />
          ))}
        </div>
      )}
    </section>
  );
}
