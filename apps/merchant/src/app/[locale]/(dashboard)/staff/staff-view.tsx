"use client";

import { ApiError, unwrap } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, Button, Card, CardTitle, DataTable, Input, PageHeader } from "@masafa/ui";
import type { ColumnDef } from "@tanstack/react-table";
import { Check, Plus, X } from "lucide-react";
import { normalizeEgyptPhone, fmtDate } from "@masafa/utils";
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

const PERMS: { key: string; owner: boolean; staff: boolean }[] = [
  { key: "orders", owner: true, staff: true },
  { key: "menu", owner: true, staff: true },
  { key: "reports", owner: true, staff: false },
  { key: "staff", owner: true, staff: false },
];

/** الموظفون (التصميم M06): جدول (الهاتف، الدور، الحالة، آخر دخول، إجراءات) وجدول صلاحيات الأدوار، و«إضافة موظف». */
export function StaffView({ storeId, selfId }: { storeId: string; selfId: string }) {
  const t = useTranslations("merchant.staff");
  const c = useTranslations("common");
  const locale = useLocale();
  const { api, mock } = useApi();
  const qc = useQueryClient();
  const [adding, setAdding] = useState(false);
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
      setAdding(false);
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
  const columns: ColumnDef<Member>[] = [
    { accessorKey: "phone", header: t("phoneCol"), cell: ({ row }) => <span dir="ltr" className="font-semibold tabular-nums">{row.original.phone}</span> },
    { id: "role", header: t("role"), cell: ({ row }) => <Badge tone={row.original.role === "MERCHANT_OWNER" ? "dark" : "neutral"}>{t(`roles.${row.original.role}`)}</Badge> },
    { id: "status", header: t("status"), cell: ({ row }) => (row.original.isActive ? <Badge tone="success">{t("active")}</Badge> : <Badge tone="danger">{t("blocked")}</Badge>) },
    { id: "last", header: t("lastLoginCol"), cell: ({ row }) => <span className="text-muted">{row.original.lastLoginAt ? fmtDate(fmt, row.original.lastLoginAt) : t("neverLoggedIn")}</span> },
    {
      id: "actions",
      header: t("actions"),
      cell: ({ row }) =>
        row.original.role === "MERCHANT_STAFF" && row.original.id !== selfId ? (
          <Button size="sm" variant="link" disabled={remove.isPending} aria-label={`${t("remove")} ${row.original.phone}`} onClick={() => remove.mutate(row.original.id)}>{t("remove")}</Button>
        ) : null,
    },
  ];
  const mark = (on: boolean) => (on ? <Check className="mx-auto size-4 text-[var(--ms-mint-700)]" aria-label={t("yes")} /> : <X className="mx-auto size-4 text-muted" aria-label={t("no")} />);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={t("title")}
        subtitle={t("hint")}
        actions={<Button onClick={() => setAdding((v) => !v)} aria-expanded={adding}><Plus className="size-[18px]" aria-hidden />{t("add")}</Button>}
      />
      {adding && (
        <Card>
          <form className="flex flex-wrap items-end gap-3" onSubmit={submit} aria-label={t("add")}>
            <div className="min-w-64"><Input label={t("phone")} inputMode="tel" dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} autoFocus /></div>
            <Button type="submit" disabled={add.isPending}>{t("addConfirm")}</Button>
            <Button type="button" variant="ghost" onClick={() => setAdding(false)}>{c("cancel")}</Button>
          </form>
        </Card>
      )}
      {error && <p role="alert" className="text-label text-danger">{error}</p>}
      <DataTable
        columns={columns}
        data={list.data ?? []}
        getRowId={(r) => r.id}
        isLoading={list.isPending}
        error={list.isError && list.error}
        onRetry={() => list.refetch()}
        labels={{ loading: c("loading"), empty: c("empty"), error: c("error"), retry: c("retry"), next: c("next"), previous: c("previous"), page: (n: number) => String(n) } as never}
      />
      <Card className="flex flex-col gap-3">
        <CardTitle>{t("matrix")}</CardTitle>
        <div className="ms-glass-flat overflow-x-auto rounded-[18px] px-1.5 py-1">
          <table className="w-full text-[14px]">
            <thead>
              <tr className="text-[12px] text-muted">
                <th className="px-3.5 py-2.5 text-start font-medium">{t("permission")}</th>
                <th className="px-3.5 py-2.5 font-medium">{t("roles.MERCHANT_OWNER")}</th>
                <th className="px-3.5 py-2.5 font-medium">{t("roles.MERCHANT_STAFF")}</th>
              </tr>
            </thead>
            <tbody className="ms-zebra">
              {PERMS.map((p) => (
                <tr key={p.key} className="border-t border-black/5">
                  <td className="px-3.5 py-[11px]">{t(`perm.${p.key}`)}</td>
                  <td className="px-3.5 py-[11px]">{mark(p.owner)}</td>
                  <td className="px-3.5 py-[11px]">{mark(p.staff)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
