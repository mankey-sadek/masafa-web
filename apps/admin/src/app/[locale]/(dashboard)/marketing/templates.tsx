"use client";

import { unwrap, type Template } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, Button, Card, ErrorState, Input, LoadingState, Textarea } from "@masafa/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { adminMocks } from "@/lib/mocks";

function TemplateEditor({ tpl }: { tpl: Template }) {
  const t = useTranslations();
  const { api, mock } = useApi();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({ titleAr: tpl.titleAr ?? "", titleEn: tpl.titleEn ?? "", bodyAr: tpl.bodyAr ?? "", bodyEn: tpl.bodyEn ?? "", isActive: tpl.isActive ?? true });

  const save = useMutation({
    mutationFn: async (body: typeof v) =>
      mock ? adminMocks.saveTemplate(tpl.key!, body) : unwrap(await api.PUT("/admin/templates/{key}", { params: { path: { key: tpl.key! } }, body })),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "templates"] }),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!v.bodyAr.trim() || !v.bodyEn.trim()) return;
    save.mutate(v);
  };

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <code className="text-label" dir="ltr">{tpl.key}</code>
        <div className="flex items-center gap-2">
          <Badge tone={tpl.isActive ? "success" : "neutral"}>{tpl.isActive ? t("common.active") : t("common.inactive")}</Badge>
          <Button size="sm" variant="ghost" aria-expanded={open} onClick={() => setOpen((o) => !o)}>{t("common.edit")}</Button>
        </div>
      </div>
      {!open ? (
        <p className="text-body text-muted">{tpl.bodyAr}</p>
      ) : (
        <form onSubmit={submit} className="grid grid-cols-1 gap-3 md:grid-cols-2" noValidate>
          <Input label={t("admin.marketing.titleAr")} value={v.titleAr} onChange={(e) => setV((s) => ({ ...s, titleAr: e.target.value }))} />
          <Input label={t("admin.marketing.titleEn")} dir="ltr" value={v.titleEn} onChange={(e) => setV((s) => ({ ...s, titleEn: e.target.value }))} />
          <Textarea label={t("admin.marketing.bodyAr")} value={v.bodyAr} onChange={(e) => setV((s) => ({ ...s, bodyAr: e.target.value }))} />
          <Textarea label={t("admin.marketing.bodyEn")} dir="ltr" value={v.bodyEn} onChange={(e) => setV((s) => ({ ...s, bodyEn: e.target.value }))} />
          <label className="flex min-h-touch items-center gap-2 text-body">
            <input type="checkbox" className="size-5 accent-[var(--ms-brand)]" checked={v.isActive} onChange={(e) => setV((s) => ({ ...s, isActive: e.target.checked }))} />
            {t("common.active")}
          </label>
          <div className="flex items-center gap-3 md:col-span-2">
            <Button type="submit" disabled={save.isPending}>{t("common.save")}</Button>
            {save.isError && <span role="alert" className="text-label text-danger">{t("common.error")}</span>}
            {save.isSuccess && <span role="status" className="text-label text-success">{t("common.saved")}</span>}
          </div>
        </form>
      )}
    </Card>
  );
}

export function Templates() {
  const t = useTranslations();
  const { api, mock } = useApi();
  const list = useQuery({
    queryKey: ["admin", "templates", mock],
    queryFn: async (): Promise<Template[]> => (mock ? adminMocks.templates() : (unwrap(await api.GET("/admin/templates")) as Template[])),
  });
  return (
    <section className="flex flex-col gap-4" aria-labelledby="templates">
      <div>
        <h2 id="templates" className="text-h2 font-bold">{t("admin.marketing.templates")}</h2>
        <p className="text-label text-muted">{t("admin.marketing.templatesHint")}</p>
      </div>
      {list.isPending ? (
        <LoadingState label={t("common.loading")} />
      ) : list.isError ? (
        <ErrorState title={t("common.error")} retryLabel={t("common.retry")} onRetry={() => list.refetch()} error={list.error} />
      ) : (
        <div className="flex flex-col gap-3">{list.data.map((tpl) => <TemplateEditor key={tpl.key} tpl={tpl} />)}</div>
      )}
    </section>
  );
}
