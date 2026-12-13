"use client";

import { fmtDate } from "@masafa/utils";
import { unwrap, type Campaign } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, Button, Card, CardTitle, EmptyState, ErrorState, Input, LoadingState, Select, Textarea } from "@masafa/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { adminMocks } from "@/lib/mocks";

type App = "CUSTOMER" | "DRIVER" | "MERCHANT";
const APPS: App[] = ["CUSTOMER", "DRIVER", "MERCHANT"];

export function Campaigns() {
  const t = useTranslations();
  const locale = useLocale();
  const { api, mock } = useApi();
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [app, setApp] = useState<App>("CUSTOMER");
  const [scheduledAt, setScheduledAt] = useState("");
  const [error, setError] = useState<string>();

  const list = useQuery({
    queryKey: ["admin", "campaigns", mock],
    queryFn: async (): Promise<Campaign[]> => (mock ? adminMocks.campaigns() : (unwrap(await api.GET("/admin/campaigns")) as Campaign[])),
  });

  const create = useMutation({
    mutationFn: async (v: { title: string; body: string; audience: { app: App }; scheduledAt?: string }) =>
      mock ? adminMocks.createCampaign(v) : unwrap(await api.POST("/admin/campaigns", { body: v })),
    onSuccess: () => {
      setTitle("");
      setBody("");
      setScheduledAt("");
      return qc.invalidateQueries({ queryKey: ["admin", "campaigns"] });
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return setError(t("common.error"));
    setError(undefined);
    create.mutate({ title: title.trim(), body: body.trim(), audience: { app }, ...(scheduledAt ? { scheduledAt: new Date(scheduledAt).toISOString() } : {}) });
  };

  const dateFmt = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", { dateStyle: "medium", timeStyle: "short" });

  return (
    <section className="flex flex-col gap-4" aria-labelledby="campaigns">
      <h2 id="campaigns" className="text-h2 font-bold">{t("admin.marketing.campaigns")}</h2>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
            <CardTitle>{t("admin.marketing.newCampaign")}</CardTitle>
            <Select label={t("admin.marketing.audience")} value={app} onChange={(e) => setApp(e.target.value as App)}>
              {APPS.map((a) => <option key={a} value={a}>{t(`appKind.${a}`)}</option>)}
            </Select>
            <Input label={t("admin.marketing.title")} value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} />
            <Textarea label={t("admin.marketing.body")} value={body} maxLength={400} onChange={(e) => setBody(e.target.value)} />
            <Input label={t("admin.marketing.scheduledAt")} type="datetime-local" dir="ltr" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} />
            {(error || create.isError) && <p role="alert" className="text-label text-danger">{error ?? t("common.error")}</p>}
            {create.isSuccess && <p role="status" className="text-label text-success">{t("common.saved")}</p>}
            <div>
              <Button type="submit" variant="primary" disabled={create.isPending}>
                {scheduledAt ? t("admin.marketing.schedule") : t("admin.marketing.sendNow")}
              </Button>
            </div>
          </form>
        </Card>
        <div className="flex flex-col gap-3">
          {list.isPending ? (
            <LoadingState label={t("common.loading")} />
          ) : list.isError ? (
            <ErrorState title={t("common.error")} retryLabel={t("common.retry")} onRetry={() => list.refetch()} error={list.error} />
          ) : list.data.length === 0 ? (
            <Card><EmptyState title={t("common.empty")} /></Card>
          ) : (
            list.data.map((c) => (
              <Card key={c.id} className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold">{c.title}</span>
                  <Badge tone={c.sentAt ? "success" : "warning"}>
                    {c.sentAt ? t("admin.marketing.sent") : t("admin.marketing.scheduled")}
                  </Badge>
                </div>
                <p className="text-body text-muted">{c.body}</p>
                <div className="flex flex-wrap gap-3 text-caption text-tertiary">
                  <span>{c.audience?.app ? t(`appKind.${c.audience.app as App}`) : ""}</span>
                  <span>{fmtDate(dateFmt, c.sentAt ?? c.scheduledAt ?? c.createdAt!)}</span>
                  {c.stats?.recipients != null && <span>{t("admin.marketing.recipients")}: {c.stats.recipients}</span>}
                </div>
              </Card>
            ))
          )}
        </div>
      </div>
    </section>
  );
}
