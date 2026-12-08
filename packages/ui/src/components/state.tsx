"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Button } from "./button";

/**
 * حالات الشاشات حسب لوحة SW1: تحميل بهيكل رمادي، فارغ، فلاتر بلا نتائج، خطأ برمز،
 * بلا صلاحية، وToast نجاح مع تراجع. النصوص الافتراضية تأتي من StateLabelsProvider.
 */
export interface StateLabels {
  loading: string;
  error: string;
  retry: string;
  copyDetails: string;
  copied: string;
  errorCode: string;
  forbidden: string;
  forbiddenHint: string;
  undo: string;
  dismiss: string;
  noResults: string;
  noResultsHint: string;
  clearFilters: string;
}
const fallback: StateLabels = {
  loading: "Loading…",
  error: "Something went wrong",
  retry: "Retry",
  copyDetails: "Copy details",
  copied: "Copied",
  errorCode: "Code",
  forbidden: "You don't have access to this page",
  forbiddenHint: "Ask an admin to grant you the right role.",
  undo: "Undo",
  dismiss: "Dismiss",
  noResults: "No results for these filters",
  noResultsHint: "Try changing or clearing the filters.",
  clearFilters: "Clear filters",
};
const LabelsContext = createContext<StateLabels>(fallback);

export function EmptyState({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 py-12 text-center text-muted">
      <p className="text-body font-semibold text-text">{title}</p>
      {hint && <p className="text-label">{hint}</p>}
      {action}
    </div>
  );
}

/** هيكل رمادي بنفس شكل المحتوى بدل مؤشر الدوران. */
export function LoadingState({ label, rows = 4, columns = 4 }: { label?: string; rows?: number; columns?: number }) {
  const l = useContext(LabelsContext);
  return (
    <div role="status" aria-live="polite" aria-busy="true" className="flex flex-col gap-3 py-4" data-testid="skeleton">
      <span className="sr-only">{label ?? l.loading}</span>
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="flex gap-3" aria-hidden>
          {Array.from({ length: columns }, (_, c) => (
            <span
              key={c}
              className="h-4 flex-1 animate-pulse rounded bg-surface-muted motion-reduce:animate-none"
              style={{ maxWidth: c === 0 ? "40%" : undefined, animationDelay: `${(r * columns + c) * 40}ms` }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

interface ErrorLike {
  status?: number;
  code?: string;
  message?: string;
}
function describe(error: unknown): ErrorLike {
  if (!error || typeof error !== "object") return {};
  const e = error as ErrorLike;
  return { status: typeof e.status === "number" ? e.status : undefined, code: typeof e.code === "string" ? e.code : undefined, message: e.message };
}

/** خطأ برمز، مع إعادة المحاولة ونسخ التفاصيل. 403 يعرض حالة «بلا صلاحية». */
export function ErrorState({ title, retryLabel, onRetry, error }: { title?: string; retryLabel?: string; onRetry?: () => void; error?: unknown }) {
  const l = useContext(LabelsContext);
  const [copied, setCopied] = useState(false);
  const info = describe(error);
  if (info.status === 403) return <ForbiddenState />;
  const code = info.code ?? (info.status ? `HTTP_${info.status}` : undefined);
  const details = [code, info.message, typeof window !== "undefined" ? window.location.pathname : "", new Date().toISOString()].filter(Boolean).join(" · ");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(details);
      setCopied(true);
    } catch {
      /* clipboard blocked: details stay visible */
    }
  };
  return (
    <div role="alert" className="flex flex-col items-center gap-3 py-12 text-center">
      <p className="font-semibold text-danger">{title ?? l.error}</p>
      {code && (
        <p className="text-caption text-muted">
          {l.errorCode}: <span dir="ltr" className="font-mono">{code}</span>
        </p>
      )}
      <div className="flex flex-wrap justify-center gap-2">
        {onRetry && <Button variant="outline" onClick={onRetry}>{retryLabel ?? l.retry}</Button>}
        <Button variant="ghost" onClick={copy}>{copied ? l.copied : l.copyDetails}</Button>
      </div>
    </div>
  );
}

/** فلاتر بلا نتائج: رسالة مع زر مسح الفلاتر. */
export function NoResultsState({ onClear }: { onClear: () => void }) {
  const l = useContext(LabelsContext);
  return <EmptyState title={l.noResults} hint={l.noResultsHint} action={<Button variant="outline" onClick={onClear}>{l.clearFilters}</Button>} />;
}

export function ForbiddenState({ title, hint }: { title?: string; hint?: string }) {
  const l = useContext(LabelsContext);
  return (
    <div role="alert" className="flex flex-col items-center gap-2 py-12 text-center">
      <span aria-hidden className="text-h1">🔒</span>
      <p className="font-semibold">{title ?? l.forbidden}</p>
      <p className="text-label text-muted">{hint ?? l.forbiddenHint}</p>
    </div>
  );
}

interface Toast {
  id: number;
  message: string;
  onUndo?: () => void;
}
const ToastContext = createContext<(t: Omit<Toast, "id">) => void>(() => {});
export const useToast = () => useContext(ToastContext);
const TOAST_MS = 6000;

function ToastItem({ t, onClose }: { t: Toast; onClose: () => void }) {
  const l = useContext(LabelsContext);
  useEffect(() => {
    const id = setTimeout(onClose, TOAST_MS);
    return () => clearTimeout(id);
  }, [onClose]);
  return (
    <div className="ms-screen-enter pointer-events-auto flex items-center gap-3 rounded-md bg-text px-4 py-3 text-surface shadow-e2">
      <span aria-hidden>✓</span>
      <span className="text-label">{t.message}</span>
      {t.onUndo && (
        <button
          type="button"
          className="min-h-touch rounded px-2 text-label font-semibold text-brand underline-offset-2 hover:underline"
          onClick={() => {
            t.onUndo?.();
            onClose();
          }}
        >
          {l.undo}
        </button>
      )}
      <button type="button" aria-label={l.dismiss} className="min-h-touch px-1 opacity-70" onClick={onClose}>
        ✕
      </button>
    </div>
  );
}

/** يجمع نصوص الحالات وطابور الـToast. يوضع مرة واحدة في كل تطبيق. */
export function StateProvider({ labels, children }: { labels: Partial<StateLabels>; children: ReactNode }) {
  const merged = useMemo(() => ({ ...fallback, ...labels }), [labels]);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const next = useRef(0);
  const show = useCallback((t: Omit<Toast, "id">) => setToasts((s) => [...s.slice(-2), { ...t, id: ++next.current }]), []);
  const close = useCallback((id: number) => setToasts((s) => s.filter((x) => x.id !== id)), []);
  return (
    <LabelsContext.Provider value={merged}>
      <ToastContext.Provider value={show}>
        {children}
        <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4">
          {toasts.map((t) => (
            <ToastItem key={t.id} t={t} onClose={() => close(t.id)} />
          ))}
        </div>
      </ToastContext.Provider>
    </LabelsContext.Provider>
  );
}
