"use client";

import { ApiError, unwrap } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, Button, Card, CardTitle, EmptyState, ErrorState, Input, LoadingState, Select } from "@masafa/ui";
import { normalizeEgyptPhone } from "@masafa/utils";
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

function Member({ a }: { a: Account }) {
  const t = useTranslations("admin.team");
  const c = useTranslations("common");
  const locale = useLocale();
  const { api, mock } = useApi();
  const qc = useQueryClient();
  const [error, setError] = useState<string>();
  const revoke = useMutation({
    mutationFn: async (role: StaffRole) =>
      mock ? accountMocks.revoke(a.id, role) : unwrap(await api.DELETE("/admin/staff/{id}/roles/{role}", { params: { path: { id: a.id, role } } })),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "team"] }),
    onError: (e) => setError(errorText(e, (k) => (k === "error" ? c("error") : t(k)))),
  });
  const staffRoles = a.roles.filter((r) => r.role === "ADMIN" || r.role === "SUPPORT");
  const fmt = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", { dateStyle: "medium", timeStyle: "short" });
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-3 last:border-0">
      <div className="flex flex-col gap-1">
        <span dir="ltr" className="text-start font-semibold">{a.phone}</span>
        <span className="text-caption text-muted">{a.lastLoginAt ? t("lastLogin", { time: fmt.format(new Date(a.lastLoginAt)) }) : t("neverLoggedIn")}</span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {!a.isActive && <Badge tone="danger">{t("blocked")}</Badge>}
        {staffRoles.map((r) => (
          <span key={r.role} className="flex items-center gap-1">
            <Badge tone={r.role === "ADMIN" ? "brand" : "info"}>{t(`roles.${r.role}`)}</Badge>
            <Button size="sm" variant="ghost" disabled={revoke.isPending} aria-label={`${t("revoke")} ${t(`roles.${r.role}`)} ${a.phone}`} onClick={() => revoke.mutate(r.role as StaffRole)}>
              {t("revoke")}
            </Button>
          </span>
        ))}
        {error && <span role="alert" className="text-caption text-danger">{error}</span>}
      </div>
    </li>
  );
}

export function TeamView() {
  const t = useTranslations();
  const { api, mock } = useApi();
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
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-h1 font-bold">{t("admin.nav.roles")}</h1>
        <p className="text-label text-muted">{t("admin.team.hint")}</p>
      </div>
      <Card className="flex flex-col gap-4">
        <CardTitle>{t("admin.team.title")}</CardTitle>
        <AddMember />
        {q.isPending ? (
          <LoadingState label={t("common.loading")} />
        ) : q.isError ? (
          <ErrorState title={t("common.error")} retryLabel={t("common.retry")} onRetry={() => q.refetch()} error={q.error} />
        ) : q.data.length === 0 ? (
          <EmptyState title={t("common.empty")} />
        ) : (
          <ul className="flex flex-col" aria-label={t("admin.team.title")}>{q.data.map((a) => <Member key={a.id} a={a} />)}</ul>
        )}
      </Card>
    </div>
  );
}
