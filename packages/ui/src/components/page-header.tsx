import type { ReactNode } from "react";

/** رأس الصفحة حسب التصميم: العنوان وتحته سطر وصفي، والإجراءات في الطرف الآخر. */
export function PageHeader({ title, subtitle, actions }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className="text-h1 font-bold">{title}</h1>
        {subtitle && <div className="text-label text-muted">{subtitle}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
