"use client";

import { ApiError, unwrap } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, Button, Card, CardTitle, DataTable, Input, PageHeader, Select } from "@masafa/ui";
import type { ColumnDef } from "@tanstack/react-table";
import { Check, Minus, UserPlus } from "lucide-react";
import { useTableLabels } from "@/lib/labels";
import { normalizeEgyptPhone, fmtDate } from "@masafa/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { accountMocks, type Account } from "./accounts";

type StaffRole = "ADMIN" | "SUPPORT";

function errorText(e: unknown, t: (k: string) => string) {
  const code = e instanceof ApiError ? e.code : (e as { code?: string })?.code;
  if (code === "LAST_ADMIN") return t("lastAdmin");
  if (code === "CANNOT_REVOKE_SELF") return t("cannotRevokeSelf");
  if (e instanceof ApiError && e.status === 403) return t("forbidden");
  return t("error");
}

function AddMember() {
  const t = useTranslations("admin.team");
  const c = useTranslations("common");
  const { api, mock } = useApi();
  const qc = useQueryClient();
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<StaffRole>("SUPPORT");
  const [error, setError] = useState<string>();
  const add = useMutation({
    mutationFn: async (v: { phone: string; role: StaffRole }) =>
      mock ? accountMocks.addStaff(v.phone, v.role) : unwrap(await api.POST("/admin/staff", { body: v })),
    onSuccess: () => {
      setPhone("");
      void qc.invalidateQueries({ queryKey: ["admin", "team"] });
    },
    onError: (e) => setError(errorText(e, (k) => (k === "error" ? c("error") : t(k)))),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const normalized = normalizeEgyptPhone(phone);
    if (!normalized) return setError(t("invalidPhone"));
    setError(undefined);
    add.mutate({ phone: normalized, role });
  };
  return (
    <form className="flex flex-wrap items-end gap-3" onSubmit={submit} aria-label={t("add")}>
      <Input label={t("phone")} inputMode="tel" dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} />
      <div className="w-44">
        <Select label={t("role")} value={role} onChange={(e) => setRole(e.target.value as StaffRole)}>
          <option value="SUPPORT">{t("roles.SUPPORT")}</option>
          <option value="ADMIN">{t("roles.ADMIN")}</option>
        </Select>
      </div>
      <Button type="submit" disabled={add.isPending}>{t("add")}</Button>
      {error && <span role="alert" className="text-label text-danger">{error}</span>}
      {add.isSuccess && !error && <span role="status" className="text-label text-success">{c("saved")}</span>}
    </form>
  );
}

/** مصفوفة الصلاحيات (التصميم A12). الأدوار ثابتة في الخادم حاليًا: مدير عام (ADMIN) ودعم (SUPPORT). */
const AREAS = ["orders", "drivers", "merchants", "pricing", "finance", "support", "roles"] as const;
const MATRIX: Record<StaffRole, (typeof AREAS)[number][]> = {
  ADMIN: [...AREAS],
  SUPPORT: ["orders", "support"],
};

function Matrix() {
  const t = useTranslations("admin.team");
  return (
    <div className="ms-glass overflow-x-auto rounded-[18px] px-1.5 py-1">
      <table className="ms-zebra w-full text-[14px]" aria-label={t("matrix")}>
        <thead className="text-muted">
          <tr>
            <th className="px-3.5 py-2.5 text-start text-[12px] font-medium">{t("permission")}</th>
            {(Object.keys(MATRIX) as StaffRole[]).map((r) => <th key={r} className="px-3.5 py-2.5 text-center text-[12px] font-medium">{t(`roles.${r}`)}</th>)}
          </tr>
        </thead>
        <tbody>
          {AREAS.map((area) => (
            <tr key={area}>
              <td className="px-3.5 py-[11px]">{t(`area.${area}`)}</td>
              {(Object.keys(MATRIX) as StaffRole[]).map((r) => (
                <td key={r} className="px-3.5 py-[11px] text-center">
                  {MATRIX[r].includes(area) ? <Check className="mx-auto size-4 text-success" aria-label={t("allowed")} /> : <Minus className="mx-auto size-4 text-muted" aria-label={t("notAllowed")} />}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Actions({ a }: { a: Account }) {
  const t = useTranslations("admin.team");
  const c = useTranslations("common");
  const { api, mock } = useApi();
  const qc = useQueryClient();
  const [error, setError] = useState<string>();
  const revoke = useMutation({
    mutationFn: async (role: StaffRole) =>
      mock ? accountMocks.revoke(a.id, role) : unwrap(await api.DELETE("/admin/staff/{id}/roles/{role}", { params: { path: { id: a.id, role } } })),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "team"] }),
    onError: (e) => setError(errorText(e, (k) => (k === "error" ? c("error") : t(k)))),
  });
  const add = useMutation({
    mutationFn: async (role: StaffRole) => (mock ? accountMocks.addStaff(a.phone, role) : unwrap(await api.POST("/admin/staff", { body: { phone: a.phone, role } }))),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "team"] }),
    onError: (e) => setError(errorText(e, (k) => (k === "error" ? c("error") : t(k)))),
  });
  const roles = a.roles.map((r) => r.role).filter((r): r is StaffRole => r === "ADMIN" || r === "SUPPORT");
  const other: StaffRole = roles.includes("ADMIN") ? "SUPPORT" : "ADMIN";
  return (
    <span className="flex flex-wrap items-center gap-3">
      {!roles.includes(other) && (
        <Button variant="link" disabled={add.isPending} aria-label={`${t("makeRole", { role: t(`roles.${other}`) })} ${a.phone}`} onClick={() => add.mutate(other)}>{t("edit")}</Button>
      )}
      {roles.map((r) => (
        <Button key={r} variant="link" className="!text-danger" disabled={revoke.isPending} aria-label={`${t("revoke")} ${t(`roles.${r}`)} ${a.phone}`} onClick={() => revoke.mutate(r)}>
          {roles.length > 1 ? `${t("suspend")} (${t(`roles.${r}`)})` : t("suspend")}
        </Button>
      ))}
      {error && <span role="alert" className="text-caption text-danger">{error}</span>}
    </span>
  );
}

/** التصميم A12: مصفوفة الصلاحيات، وجدول المستخدمين (المستخدم، البريد، الدور، آخر دخول) وروابط تعديل/إيقاف. */
export function TeamView() {
  const t = useTranslations();
  const locale = useLocale();
  const labels = useTableLabels();
  const { api, mock } = useApi();
  const [inviting, setInviting] = useState(false);
  const q = useQuery({
    queryKey: ["admin", "team", mock],
    queryFn: async (): Promise<Account[]> => {
      if (mock) return (await accountMocks.team()).items;
      const [admins, support] = await Promise.all(
        (["ADMIN", "SUPPORT"] as const).map(async (role) => unwrap(await api.GET("/admin/accounts", { params: { query: { role, limit: 100 } } })) as unknown as { items: Account[] }),
      );
      const seen = new Map<string, Account>();
      for (const a of [...admins!.items, ...support!.items]) seen.set(a.id, a);
      return [...seen.values()];
    },
  });
  const fmt = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", { dateStyle: "medium", timeStyle: "short" });
  const cols: ColumnDef<Account>[] = [
    { id: "user", header: t("admin.team.user"), cell: ({ row }) => <span dir="ltr" className="font-semibold">{row.original.phone}</span> },
    { id: "email", header: t("admin.team.email"), cell: ({ row }) => <span dir="ltr">{row.original.email ?? "—"}</span> },
    {
      id: "role",
      header: t("admin.team.role"),
      cell: ({ row }) => (
        <span className="flex flex-wrap gap-1">
          {row.original.roles.filter((r) => r.role === "ADMIN" || r.role === "SUPPORT").map((r) => <Badge key={r.role} tone={r.role === "ADMIN" ? "brand" : "info"}>{t(`admin.team.roles.${r.role as StaffRole}`)}</Badge>)}
          {!row.original.isActive && <Badge tone="danger">{t("admin.team.blocked")}</Badge>}
        </span>
      ),
    },
    { id: "last", header: t("admin.team.lastLoginCol"), cell: ({ row }) => (row.original.lastLoginAt ? fmtDate(fmt, row.original.lastLoginAt) : <span className="text-muted">{t("admin.team.neverLoggedIn")}</span>) },
    { id: "act", header: "", cell: ({ row }) => <Actions key={row.original.roles.map((r) => r.role).join()} a={row.original} /> },
  ];
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={t("admin.nav.roles")}
        subtitle={t("admin.team.hint")}
        actions={<Button aria-expanded={inviting} onClick={() => setInviting((x) => !x)}><UserPlus className="size-[18px]" aria-hidden />{t("admin.team.invite")}</Button>}
      />
      {inviting && <Card className="flex flex-col gap-3"><CardTitle>{t("admin.team.invite")}</CardTitle><AddMember /></Card>}
      <Matrix />
      <DataTable columns={cols} data={q.data ?? []} getRowId={(r) => r.id} isLoading={q.isPending} error={q.isError && q.error} onRetry={() => q.refetch()} labels={labels} />
    </div>
  );
}
