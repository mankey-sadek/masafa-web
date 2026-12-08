"use client";

import { ApiError, unwrap } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, Button, Card, CardTitle, EmptyState, ErrorState, Input, LoadingState } from "@masafa/ui";
import { normalizeEgyptPhone } from "@masafa/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";

interface Member { id: string; phone: string; isActive: boolean; lastLoginAt: string | null; role: "MERCHANT_OWNER" | "MERCHANT_STAFF" }

let mockStaff: Member[] = [
  { id: "mock-owner", phone: "+201012345678", isActive: true, lastLoginAt: "2026-12-08T07:00:00Z", role: "MERCHANT_OWNER" },
  { id: "00000000-0000-4000-8000-0000000000e1", phone: "+201011110000", isActive: true, lastLoginAt: null, role: "MERCHANT_STAFF" },
];
const wait = () => new Promise((r) => setTimeout(r, 120));
const staffMocks = {
  async list() { await wait(); return mockStaff; },
  async add(phone: string) { await wait(); mockStaff = [...mockStaff, { id: `m-${Date.now()}`, phone, isActive: true, lastLoginAt: null, role: "MERCHANT_STAFF" }]; },
  async remove(id: string) { await wait(); mockStaff = mockStaff.filter((m) => m.id !== id); },
};

export function StaffView({ storeId, selfId }: { storeId: string; selfId: string }) {
  const t = useTranslations("merchant.staff");
  const c = useTranslations("common");
  const locale = useLocale();
  const { api, mock } = useApi();
  const qc = useQueryClient();
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string>();
  const key = ["merchant", "staff", storeId, mock];
  const list = useQuery({
    queryKey: key,
    queryFn: async (): Promise<Member[]> =>
      mock ? staffMocks.list() : (unwrap(await api.GET("/merchant/staff/{storeId}", { params: { path: { storeId } } })) as unknown as Member[]),
  });
  const add = useMutation({
    mutationFn: async (p: string) => (mock ? staffMocks.add(p) : unwrap(await api.POST("/merchant/staff/{storeId}", { params: { path: { storeId } }, body: { phone: p } }))),
    onSuccess: () => {
      setPhone("");
      void qc.invalidateQueries({ queryKey: key });
    },
    onError: (e) => setError(e instanceof ApiError && e.status === 403 ? t("ownerOnly") : c("error")),
  });
  const remove = useMutation({
    mutationFn: async (id: string) =>
      mock ? staffMocks.remove(id) : unwrap(await api.DELETE("/merchant/staff/{storeId}/{accountId}", { params: { path: { storeId, accountId: id } } })),
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
    onError: () => setError(c("error")),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const p = normalizeEgyptPhone(phone);
    if (!p) return setError(t("invalidPhone"));
    setError(undefined);
    add.mutate(p);
  };
  const fmt = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", { dateStyle: "medium", timeStyle: "short" });

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <CardTitle>{t("title")}</CardTitle>
        <p className="text-label text-muted">{t("hint")}</p>
      </div>
      <form className="flex flex-wrap items-end gap-3" onSubmit={submit} aria-label={t("add")}>
        <Input label={t("phone")} inputMode="tel" dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} />
        <Button type="submit" disabled={add.isPending}>{t("add")}</Button>
      </form>
      {error && <p role="alert" className="text-label text-danger">{error}</p>}
      {list.isPending ? (
        <LoadingState label={c("loading")} />
      ) : list.isError ? (
        <ErrorState title={c("error")} retryLabel={c("retry")} onRetry={() => list.refetch()} error={list.error} />
      ) : list.data.length === 0 ? (
        <EmptyState title={c("empty")} />
      ) : (
        <ul className="flex flex-col" aria-label={t("title")}>
          {list.data.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-border py-3 last:border-0">
              <div className="flex flex-col">
                <span dir="ltr" className="text-start font-semibold">{m.phone}</span>
                <span className="text-caption text-muted">{m.lastLoginAt ? t("lastLogin", { time: fmt.format(new Date(m.lastLoginAt)) }) : t("neverLoggedIn")}</span>
              </div>
              <div className="flex items-center gap-2">
                <Badge tone={m.role === "MERCHANT_OWNER" ? "brand" : "neutral"}>{t(`roles.${m.role}`)}</Badge>
                {!m.isActive && <Badge tone="danger">{t("blocked")}</Badge>}
                {m.role === "MERCHANT_STAFF" && m.id !== selfId && (
                  <Button size="sm" variant="ghost" disabled={remove.isPending} aria-label={`${t("remove")} ${m.phone}`} onClick={() => remove.mutate(m.id)}>{t("remove")}</Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
