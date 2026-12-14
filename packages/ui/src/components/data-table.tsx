"use client";

import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import { cn } from "../lib/cn";
import { Button } from "./button";
import { EmptyState, ErrorState, LoadingState, NoResultsState } from "./state";

declare module "@tanstack/react-table" {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData, TValue> {
    /** نص طويل يلتف على أكثر من سطر بدل ما يوسّع الجدول (الافتراضي سطر واحد). */
    wrap?: boolean;
    /** عنوان العمود يلتف على سطرين (للعناوين الطويلة فوق أرقام قصيرة). */
    wrapHeader?: boolean;
    /** تفاصيل ثانوية تظهر من عرض xl فقط علشان الجدول يدخل في الشاشات الأصغر. */
    xlOnly?: boolean;
  }
}

/**
 * جدول بيانات يعمل بالترقيم والفرز من الخادم فقط (قاعدة: لا تحميل لكل البيانات).
 * الصفحة الأب تملك الحالة (page, sorting) وتمررها لاستعلام TanStack Query.
 */
export interface DataTableProps<T> {
  columns: ColumnDef<T, any>[];
  data: T[];
  /**
   * الترقيم من الخادم. يدعم الترقيم بالصفحات (pageCount معروف)
   * وبالمؤشر cursor (pageCount غير معروف، و canNext من nextCursor).
   */
  pagination?: {
    page: number;
    pageCount?: number;
    canPrev: boolean;
    canNext: boolean;
    onPrev: () => void;
    onNext: () => void;
  };
  sorting?: SortingState;
  onSortingChange?: (sorting: SortingState) => void;
  isLoading?: boolean;
  /** true أو كائن الخطأ (لعرض رمزه، و403 تعرض «بلا صلاحية»). */
  error?: unknown;
  onRetry?: () => void;
  /** يظهر «مسح الفلاتر» لما الجدول فاضي والفلاتر مفعّلة. */
  onClearFilters?: () => void;
  labels: {
    loading: string;
    empty: string;
    error: string;
    retry: string;
    next: string;
    previous: string;
    pageOf: (page: number, pages?: number) => string;
  };
  getRowId?: (row: T) => string;
}

export function DataTable<T>({
  columns,
  data,
  pagination,
  sorting = [],
  onSortingChange,
  isLoading,
  error,
  onRetry,
  onClearFilters,
  labels,
  getRowId,
}: DataTableProps<T>) {
  const table = useReactTable({
    data,
    columns,
    getRowId,
    state: { sorting },
    manualPagination: true,
    manualSorting: true,
    manualFiltering: true,
    onSortingChange: (updater) => {
      if (!onSortingChange) return;
      onSortingChange(typeof updater === "function" ? updater(sorting) : updater);
    },
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <div className="flex flex-col gap-3">
      <div className="ms-glass overflow-x-auto rounded-card px-1.5 py-1">
        <table className="ms-zebra w-full text-body">
          <thead className="text-muted">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((header) => {
                  const sortable = header.column.getCanSort() && !!onSortingChange;
                  const dir = header.column.getIsSorted();
                  return (
                    <th
                      key={header.id}
                      scope="col"
                      aria-sort={dir === "asc" ? "ascending" : dir === "desc" ? "descending" : undefined}
                      className={cn("px-2.5 py-2.5 text-start text-caption font-medium xl:px-3.5", header.column.columnDef.meta?.wrapHeader || header.column.columnDef.meta?.wrap ? "whitespace-normal" : "whitespace-nowrap", header.column.columnDef.meta?.xlOnly && "hidden xl:table-cell")}
                    >
                      {header.isPlaceholder ? null : sortable ? (
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 hover:text-text"
                          onClick={header.column.getToggleSortingHandler()}
                        >
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          <span aria-hidden>{dir === "asc" ? "▲" : dir === "desc" ? "▼" : ""}</span>
                        </button>
                      ) : (
                        flexRender(header.column.columnDef.header, header.getContext())
                      )}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr key={row.id} className="transition-colors hover:bg-white/60">
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id} className={cn("px-2.5 py-[11px] xl:px-3.5", cell.column.columnDef.meta?.wrap ? "min-w-20 max-w-56 whitespace-normal" : "whitespace-nowrap", cell.column.columnDef.meta?.xlOnly && "hidden xl:table-cell")}>
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {isLoading ? (
          <LoadingState label={labels.loading} rows={5} columns={Math.min(columns.length, 6)} />
        ) : error ? (
          <ErrorState title={labels.error} retryLabel={labels.retry} onRetry={onRetry} error={error === true ? undefined : error} />
        ) : data.length === 0 ? (
          onClearFilters ? <NoResultsState onClear={onClearFilters} /> : <EmptyState title={labels.empty} />
        ) : null}
      </div>
      {pagination && (pagination.canPrev || pagination.canNext) && (
      <nav className={cn("flex items-center justify-between gap-2 text-body text-muted")} aria-label="pagination">
        <span>{labels.pageOf(pagination.page, pagination.pageCount)}</span>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={!pagination.canPrev || isLoading} onClick={pagination.onPrev}>
            {labels.previous}
          </Button>
          <Button variant="outline" size="sm" disabled={!pagination.canNext || isLoading} onClick={pagination.onNext}>
            {labels.next}
          </Button>
        </div>
      </nav>
      )}
    </div>
  );
}
