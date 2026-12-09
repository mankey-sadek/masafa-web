"use client";

import { unwrap } from "@masafa/api";
import { useApi } from "@masafa/api/react";
import { Badge, Button, Card, EmptyState, ErrorState, Input, LoadingState, PageHeader, Select, Switch, Textarea, useToast } from "@masafa/ui";
import { Plus } from "lucide-react";
import { formatMoney, parsePounds } from "@masafa/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { catalogMocks, saleActive, UNITS, uploadImage, type Category, type Menu, type Product, type ProductInput, type Unit } from "@/lib/catalog";

const toLocalInput = (iso?: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

function useMenu(storeId: string) {
  const { api, mock } = useApi();
  return useQuery({
    queryKey: ["merchant", "menu", storeId, mock],
    queryFn: async (): Promise<Menu> =>
      mock ? catalogMocks.menu() : (unwrap(await api.GET("/merchant/stores/{storeId}/menu", { params: { path: { storeId } } })) as unknown as Menu),
  });
}

function NewCategory({ storeId }: { storeId: string }) {
  const t = useTranslations("merchant.menu");
  const c = useTranslations("common");
  const { api, mock } = useApi();
  const qc = useQueryClient();
  const [v, setV] = useState({ nameAr: "", nameEn: "" });
  const [error, setError] = useState<string>();
  const add = useMutation({
    mutationFn: async () =>
      mock ? catalogMocks.addCategory(v) : unwrap(await api.POST("/merchant/stores/{storeId}/categories", { params: { path: { storeId } }, body: v })),
    onSuccess: () => {
      setV({ nameAr: "", nameEn: "" });
      void qc.invalidateQueries({ queryKey: ["merchant", "menu", storeId] });
    },
    onError: () => setError(c("error")),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!v.nameAr.trim() || !v.nameEn.trim()) return setError(t("bothNames"));
    setError(undefined);
    add.mutate();
  };
  return (
    <form className="flex flex-wrap items-end gap-2" onSubmit={submit} aria-label={t("newCategory")}>
      <Input label={t("categoryAr")} value={v.nameAr} onChange={(e) => setV((s) => ({ ...s, nameAr: e.target.value }))} />
      <Input label={t("categoryEn")} dir="ltr" value={v.nameEn} onChange={(e) => setV((s) => ({ ...s, nameEn: e.target.value }))} />
      <Button type="submit" variant="outline" disabled={add.isPending}>{t("addCategory")}</Button>
      {error && <span role="alert" className="text-label text-danger">{error}</span>}
    </form>
  );
}

/** رأس القسم: إعادة تسمية، إخفاء/إظهار، حذف (الأصناف تنتقل لـ«بدون قسم»). */
function CategoryHeader({ storeId, cat, count }: { storeId: string; cat: Category; count: number }) {
  const t = useTranslations("merchant.menu");
  const c = useTranslations("common");
  const { api, mock } = useApi();
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [v, setV] = useState({ nameAr: cat.nameAr, nameEn: cat.nameEn });
  const [image, setImage] = useState<{ key: string; previewUrl: string } | null>();
  const [uploading, setUploading] = useState(false);
  const [imgError, setImgError] = useState<string>();
  const done = () => void qc.invalidateQueries({ queryKey: ["merchant", "menu", storeId] });
  const path = { storeId, categoryId: cat.id };
  const toast = useToast();
  const patch = useMutation({
    mutationFn: async ({ undo: _undo, ...body }: { nameAr?: string; nameEn?: string; isActive?: boolean; imageKey?: string | null; undo?: boolean }) =>
      mock
        ? catalogMocks.updateCategory(cat.id, body, image?.previewUrl)
        : unwrap(await api.PATCH("/merchant/stores/{storeId}/categories/{categoryId}", { params: { path }, body: body as never })),
    onSuccess: (_, v) => {
      setEditing(false);
      setImage(undefined);
      done();
      if (v.isActive !== undefined && !v.undo)
        toast({ message: t(v.isActive ? "toastShown" : "toastHidden", { name: cat.nameAr }), onUndo: () => patch.mutate({ isActive: !v.isActive, undo: true }) });
    },
  });
  const del = useMutation({
    mutationFn: async () =>
      mock ? catalogMocks.deleteCategory(cat.id) : unwrap(await api.DELETE("/merchant/stores/{storeId}/categories/{categoryId}", { params: { path } })),
    onSuccess: done,
  });
  const busy = patch.isPending || del.isPending;
  const save = (e: FormEvent) => {
    e.preventDefault();
    if (v.nameAr.trim() && v.nameEn.trim())
      patch.mutate({ nameAr: v.nameAr.trim(), nameEn: v.nameEn.trim(), ...(image !== undefined ? { imageKey: image?.key ?? null } : {}) });
  };
  const pick = async (file?: File) => {
    if (!file) return;
    setUploading(true);
    setImgError(undefined);
    try {
      setImage(await uploadImage(api, storeId, file, mock));
    } catch (e) {
      setImgError(e instanceof Error && e.message === "SIZE" ? t("imageTooBig") : e instanceof Error && e.message === "TYPE" ? t("imageType") : c("error"));
    } finally {
      setUploading(false);
    }
  };
  const thumb = image === null ? null : (image?.previewUrl ?? cat.imageUrl);

  if (editing)
    return (
      <form className="flex flex-wrap items-end gap-2" onSubmit={save} aria-label={t("editCategory")}>
        <Input label={t("categoryAr")} value={v.nameAr} onChange={(e) => setV((s) => ({ ...s, nameAr: e.target.value }))} />
        <Input label={t("categoryEn")} dir="ltr" value={v.nameEn} onChange={(e) => setV((s) => ({ ...s, nameEn: e.target.value }))} />
        <div className="flex items-end gap-2">
          {thumb ? <img src={thumb} alt="" className="size-11 rounded-md object-cover" /> : <span className="size-11 rounded-md bg-surface-muted" aria-hidden />}
          <label className="flex flex-col gap-1 text-label font-semibold">
            {t("categoryImage")}
            <input type="file" accept="image/jpeg,image/png,image/webp" className="max-w-52 font-normal" onChange={(e) => pick(e.target.files?.[0])} />
          </label>
          {thumb && <Button type="button" size="sm" variant="ghost" onClick={() => setImage(null)}>{t("removeImage")}</Button>}
        </div>
        <Button type="submit" size="sm" disabled={busy || uploading || !v.nameAr.trim() || !v.nameEn.trim()}>{c("save")}</Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => { setEditing(false); setImage(undefined); }}>{c("cancel")}</Button>
        {imgError && <span role="alert" className="w-full text-caption text-danger">{imgError}</span>}
      </form>
    );
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="flex items-center gap-2 text-h3 font-semibold">
        {cat.imageUrl && <img src={cat.imageUrl} alt="" className="size-8 rounded-md object-cover" />}
        {cat.nameAr}
        {!cat.isActive && <Badge tone="neutral">{t("hiddenCategory")}</Badge>}
        <Badge tone="neutral">{count}</Badge>
      </h2>
      <div className="flex flex-wrap items-center gap-1">
        <Button size="sm" variant="ghost" disabled={busy} onClick={() => setEditing(true)}>{t("rename")}</Button>
        <Button size="sm" variant="ghost" disabled={busy} onClick={() => patch.mutate({ isActive: !cat.isActive })}>{cat.isActive ? t("hide") : t("show")}</Button>
        {confirm ? (
          <>
            <span className="text-caption text-muted">{t("deleteCategoryHint")}</span>
            <Button size="sm" variant="danger" disabled={busy} onClick={() => del.mutate()}>{t("confirmDelete")}</Button>
            <Button size="sm" variant="ghost" onClick={() => setConfirm(false)}>{c("cancel")}</Button>
          </>
        ) : (
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => setConfirm(true)}>{t("deleteCategory")}</Button>
        )}
        {(patch.isError || del.isError) && <span role="alert" className="text-caption text-danger">{c("error")}</span>}
      </div>
    </div>
  );
}

/** نموذج إضافة/تعديل منتج. مجموعات الإضافات الحالية تُحفظ كما هي (تعديلها من تطبيق لاحق). */
function ProductForm({ storeId, categories, product, onDone }: { storeId: string; categories: Category[]; product?: Product; onDone: () => void }) {
  const t = useTranslations("merchant.menu");
  const c = useTranslations("common");
  const { api, mock } = useApi();
  const qc = useQueryClient();
  const [v, setV] = useState({
    categoryId: product?.categoryId ?? categories[0]?.id ?? "",
    nameAr: product?.nameAr ?? "",
    nameEn: product?.nameEn ?? "",
    descriptionAr: product?.descriptionAr ?? "",
    descriptionEn: product?.descriptionEn ?? "",
    price: product ? String(product.price / 100) : "",
    salePrice: product?.salePrice != null ? String(product.salePrice / 100) : "",
    saleEndsAt: toLocalInput(product?.saleEndsAt),
    unit: (product?.unit ?? "") as Unit | "",
    unitAmount: product?.unitAmount != null ? String(product.unitAmount) : "",
    isAvailable: product?.isAvailable ?? true,
  });
  const [image, setImage] = useState<{ key: string; previewUrl: string }>();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string>();
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV((s) => ({ ...s, [k]: e.target.value }));

  const save = useMutation({
    mutationFn: async (body: ProductInput) => {
      if (mock) return catalogMocks.saveProduct(product?.id ?? null, body, image?.previewUrl);
      return product
        ? unwrap(await api.PUT("/merchant/stores/{storeId}/products/{productId}", { params: { path: { storeId, productId: product.id } }, body: body as never }))
        : unwrap(await api.POST("/merchant/stores/{storeId}/products", { params: { path: { storeId } }, body: body as never }));
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["merchant", "menu", storeId] });
      onDone();
    },
    onError: () => setError(c("error")),
  });

  const pick = async (file?: File) => {
    if (!file) return;
    setUploading(true);
    setError(undefined);
    try {
      setImage(await uploadImage(api, storeId, file, mock));
    } catch (e) {
      setError(e instanceof Error && e.message === "SIZE" ? t("imageTooBig") : e instanceof Error && e.message === "TYPE" ? t("imageType") : c("error"));
    } finally {
      setUploading(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const price = parsePounds(v.price);
    if (!v.nameAr.trim() || !v.nameEn.trim()) return setError(t("bothNames"));
    if (price == null || price <= 0) return setError(t("invalidPrice"));
    const sale = v.salePrice.trim() ? parsePounds(v.salePrice) : null;
    if (v.salePrice.trim() && (sale == null || sale <= 0 || sale >= price)) return setError(t("salePriceInvalid"));
    const saleEndsAt = sale != null && v.saleEndsAt ? new Date(v.saleEndsAt).toISOString() : null;
    if (saleEndsAt && new Date(saleEndsAt) <= new Date()) return setError(t("saleEndsPast"));
    const unitAmount = v.unit && v.unitAmount.trim() ? Number(v.unitAmount) : null;
    if (unitAmount != null && !(Number.isInteger(unitAmount) && unitAmount > 0)) return setError(t("unitAmountInvalid"));
    setError(undefined);
    save.mutate({
      ...(v.categoryId ? { categoryId: v.categoryId } : {}),
      nameAr: v.nameAr.trim(),
      nameEn: v.nameEn.trim(),
      ...(v.descriptionAr.trim() ? { descriptionAr: v.descriptionAr.trim() } : {}),
      ...(v.descriptionEn.trim() ? { descriptionEn: v.descriptionEn.trim() } : {}),
      ...(image ? { imageKey: image.key } : product?.imageKey ? { imageKey: product.imageKey } : {}),
      price,
      // null يلغي القيمة القديمة عند التعديل
      ...(sale != null || product?.salePrice != null ? { salePrice: sale, saleEndsAt } : {}),
      ...(v.unit || product?.unit ? { unit: v.unit || null, unitAmount: v.unit ? unitAmount : null } : {}),
      isAvailable: v.isAvailable,
      ...(product?.optionGroups?.length ? { optionGroups: product.optionGroups } : {}),
    });
  };

  const src = image?.previewUrl ?? product?.imageUrl;
  return (
    <form className="flex flex-col gap-3 rounded-md border border-border p-3" onSubmit={submit} aria-label={product ? t("editProduct") : t("newProduct")}>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <Input label={t("nameAr")} value={v.nameAr} onChange={set("nameAr")} />
        <Input label={t("nameEn")} dir="ltr" value={v.nameEn} onChange={set("nameEn")} />
        <Textarea label={t("descriptionAr")} value={v.descriptionAr} onChange={set("descriptionAr")} />
        <Textarea label={t("descriptionEn")} dir="ltr" value={v.descriptionEn} onChange={set("descriptionEn")} />
        <Input label={`${t("price")} (${c("egp")})`} inputMode="decimal" dir="ltr" value={v.price} onChange={set("price")} />
        <Input label={`${t("salePrice")} (${c("egp")})`} inputMode="decimal" dir="ltr" placeholder={t("salePriceHint")} value={v.salePrice} onChange={set("salePrice")} />
        <Input type="datetime-local" label={t("saleEndsAt")} disabled={!v.salePrice.trim()} value={v.saleEndsAt} onChange={set("saleEndsAt")} />
        <Select label={t("category")} value={v.categoryId} onChange={set("categoryId")}>
          <option value="">{t("noCategory")}</option>
          {categories.map((cat) => <option key={cat.id} value={cat.id}>{cat.nameAr}</option>)}
        </Select>
        <Select label={t("unit")} value={v.unit} onChange={set("unit")}>
          <option value="">{t("noUnit")}</option>
          {UNITS.map((u) => <option key={u} value={u}>{t(`units.${u}`)}</option>)}
        </Select>
        <Input label={t("unitAmount")} inputMode="numeric" dir="ltr" disabled={!v.unit} value={v.unitAmount} onChange={set("unitAmount")} />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {src ? <img src={src} alt="" className="size-16 rounded-md object-cover" /> : <span className="size-16 rounded-md bg-surface-muted" aria-hidden />}
        <label className="flex flex-col gap-1 text-label font-semibold">
          {t("image")}
          <input type="file" accept="image/jpeg,image/png,image/webp" className="font-normal" onChange={(e) => pick(e.target.files?.[0])} />
        </label>
        <label className="flex items-center gap-2 text-label">
          <input type="checkbox" className="size-5" checked={v.isAvailable} onChange={(e) => setV((s) => ({ ...s, isAvailable: e.target.checked }))} />
          {t("available")}
        </label>
      </div>
      {product && product.optionGroups.length > 0 && <p className="text-caption text-muted">{t("optionsKept", { n: product.optionGroups.length })}</p>}
      {error && <p role="alert" className="text-label text-danger">{error}</p>}
      <div className="flex gap-2">
        <Button type="submit" disabled={save.isPending || uploading}>{c("save")}</Button>
        <Button variant="ghost" onClick={onDone}>{c("cancel")}</Button>
      </div>
    </form>
  );
}

/** صف صنف في جدول القائمة (التصميم 14): الصورة والاسم، القسم، السعر، مفتاح متاح، إجراءات. */
function ProductRow({ storeId, p, categories, onEdit }: { storeId: string; p: Product; categories: Category[]; onEdit: () => void }) {
  const t = useTranslations("merchant.menu");
  const c = useTranslations("common");
  const locale = useLocale() as "ar" | "en";
  const { api, mock } = useApi();
  const qc = useQueryClient();
  const [confirm, setConfirm] = useState(false);
  const refresh = () => qc.invalidateQueries({ queryKey: ["merchant", "menu", storeId] });
  const toast = useToast();
  const name = locale === "ar" ? p.nameAr : p.nameEn;
  const cat = categories.find((x) => x.id === p.categoryId);
  const toggle = useMutation({
    mutationFn: async ({ isAvailable }: { isAvailable: boolean; undo?: boolean }) =>
      mock ? catalogMocks.setAvailable(p.id, isAvailable) : unwrap(await api.PATCH("/merchant/stores/{storeId}/products/{productId}", { params: { path: { storeId, productId: p.id } }, body: { isAvailable } })),
    onSuccess: (_, v) => {
      void refresh();
      if (!v.undo)
        toast({ message: t(v.isAvailable ? "toastAvailable" : "toastUnavailable", { name }), onUndo: () => toggle.mutate({ isAvailable: !v.isAvailable, undo: true }) });
    },
  });
  const remove = useMutation({
    mutationFn: async () =>
      mock ? catalogMocks.remove(p.id) : unwrap(await api.DELETE("/merchant/stores/{storeId}/products/{productId}", { params: { path: { storeId, productId: p.id } } })),
    onSuccess: refresh,
  });

  return (
    <tr aria-label={name}>
      <td className="px-3 py-2">
        <div className="flex items-center gap-3">
          {p.imageUrl ? <img src={p.imageUrl} alt="" className="size-10 rounded-[10px] object-cover" /> : <span className="size-10 rounded-[10px] bg-[var(--ms-mint-50)]" aria-hidden />}
          <span className="flex flex-col">
            <span className="font-semibold">{name}</span>
            {!p.isAvailable && <span className="text-caption text-warning">{t("unavailable")}</span>}
          </span>
        </div>
      </td>
      <td className="px-3 py-2 text-muted">{cat ? (locale === "ar" ? cat.nameAr : cat.nameEn) : t("noCategory")}</td>
      <td className="px-3 py-2 tabular-nums whitespace-nowrap">
        {saleActive(p) ? (
          <span className="flex items-center gap-2">
            <span className="font-semibold text-link">{formatMoney(p.salePrice!, locale)}</span>
            <s className="text-caption text-muted">{formatMoney(p.price, locale)}</s>
            <Badge tone="success">{t("onSale")}</Badge>
          </span>
        ) : (
          formatMoney(p.price, locale)
        )}
      </td>
      <td className="px-3 py-2">
        <Switch checked={p.isAvailable} disabled={toggle.isPending} label={`${t("available")} ${p.nameAr}`} onChange={(v) => toggle.mutate({ isAvailable: v })} />
      </td>
      <td className="px-3 py-2">
        <div className="flex flex-wrap items-center gap-1">
          <Button size="sm" variant="ghost" className="text-link underline-offset-4 hover:underline" onClick={onEdit}>{p.optionGroups.length ? t("editWithOptions") : c("edit")}</Button>
          {confirm ? (
            <>
              <Button size="sm" variant="danger" disabled={remove.isPending} onClick={() => remove.mutate()}>{t("confirmDelete")}</Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirm(false)}>{c("cancel")}</Button>
            </>
          ) : (
            <Button size="sm" variant="ghost" onClick={() => setConfirm(true)}>{t("delete")}</Button>
          )}
        </div>
      </td>
    </tr>
  );
}

/** «كل الأصناف» أو قسم محدد أو «بدون قسم». */
type CatFilter = "all" | "none" | string;

export function MenuView({ storeId }: { storeId: string }) {
  const t = useTranslations("merchant.menu");
  const tn = useTranslations();
  const c = useTranslations("common");
  const locale = useLocale() as "ar" | "en";
  const q = useMenu(storeId);
  const [panel, setPanel] = useState<null | "product" | "category" | { edit: Product }>(null);
  const [filter, setFilter] = useState<CatFilter>("all");
  if (q.isPending) return <LoadingState label={c("loading")} />;
  if (q.isError) return <ErrorState title={c("error")} retryLabel={c("retry")} onRetry={() => q.refetch()} error={q.error} />;
  const { categories, products } = q.data;
  const active = filter === "all" || filter === "none" || categories.some((cat) => cat.id === filter) ? filter : "all";
  const orphan = (p: Product) => !p.categoryId || !categories.some((cat) => cat.id === p.categoryId);
  const shown = products.filter((p) => (active === "all" ? true : active === "none" ? orphan(p) : p.categoryId === active));
  const current = categories.find((cat) => cat.id === active);
  const orphans = products.filter(orphan).length;
  const filters: { key: CatFilter; label: string; n: number; hidden?: boolean }[] = [
    { key: "all", label: t("allItems"), n: products.length },
    ...categories.map((cat) => ({ key: cat.id, label: locale === "ar" ? cat.nameAr : cat.nameEn, n: products.filter((p) => p.categoryId === cat.id).length, hidden: !cat.isActive })),
    ...(orphans ? [{ key: "none" as const, label: t("noCategory"), n: orphans }] : []),
  ];

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={tn("merchant.nav.menu")}
        subtitle={t("subtitle")}
        actions={
          <>
            <Button variant="outline" onClick={() => setPanel(panel === "category" ? null : "category")}><Plus aria-hidden size={16} />{t("newCategoryBtn")}</Button>
            <Button onClick={() => setPanel(panel === "product" ? null : "product")}><Plus aria-hidden size={16} />{t("addProduct")}</Button>
          </>
        }
      />
      {panel === "category" && <Card><NewCategory storeId={storeId} /></Card>}
      {panel === "product" && <Card><ProductForm storeId={storeId} categories={categories} onDone={() => setPanel(null)} /></Card>}
      {panel && typeof panel === "object" && (
        <Card><ProductForm key={panel.edit.id} storeId={storeId} categories={categories} product={panel.edit} onDone={() => setPanel(null)} /></Card>
      )}
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <nav aria-label={t("categories")} className="ms-glass flex flex-col gap-0.5 rounded-[20px] p-2">
          {filters.map((f) => (
            <button
              key={f.key}
              type="button"
              aria-pressed={active === f.key}
              onClick={() => setFilter(f.key)}
              className={`flex min-h-10 items-center justify-between gap-2 rounded-[12px] px-3 text-start text-label ${active === f.key ? "bg-[var(--ms-tint-active)] font-bold text-text" : "text-muted hover:bg-white/60"}`}
            >
              <span className={f.hidden ? "line-through" : undefined}>{f.label}</span>
              <span className="tabular-nums text-caption">{f.n}</span>
            </button>
          ))}
        </nav>
        <Card className="flex min-w-0 flex-col gap-3 p-2">
          {current && <div className="px-2 pt-1"><CategoryHeader storeId={storeId} cat={current} count={shown.length} /></div>}
          {shown.length === 0 ? (
            <EmptyState title={products.length === 0 ? t("empty") : t("emptyCategory")} />
          ) : (
            <div className="overflow-x-auto">
              <table className="ms-zebra w-full text-body">
                <thead className="text-caption text-muted">
                  <tr>
                    {["colItem", "colCategory", "colPrice", "colAvailable", "colActions"].map((h) => (
                      <th key={h} className="px-3 py-2 text-start font-medium whitespace-nowrap">{t(h)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="ms-stagger">
                  {shown.map((p) => <ProductRow key={p.id} storeId={storeId} p={p} categories={categories} onEdit={() => setPanel({ edit: p })} />)}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
