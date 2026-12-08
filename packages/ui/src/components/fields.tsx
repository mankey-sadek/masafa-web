import { useId, type ReactNode, type Ref, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "../lib/cn";

const control = "min-h-touch rounded-[12px] border border-border bg-white/75 px-3 text-body text-text focus:border-focus focus:outline-2 focus:outline-focus/30";

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  ref?: Ref<HTMLSelectElement>;
  children: ReactNode;
}

export function Select({ label, id, className, children, ...props }: SelectProps) {
  const autoId = useId();
  const selectId = id ?? autoId;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={selectId} className="text-label font-semibold text-text">
        {label}
      </label>
      <select id={selectId} className={cn(control, className)} {...props}>
        {children}
      </select>
    </div>
  );
}

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
}

export function Textarea({ label, id, className, ...props }: TextareaProps) {
  const autoId = useId();
  const areaId = id ?? autoId;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={areaId} className="text-label font-semibold text-text">
        {label}
      </label>
      <textarea id={areaId} className={cn(control, "min-h-24 py-2", className)} {...props} />
    </div>
  );
}

/** مدى تاريخين (شامل) بأسماء من الصفحة. القيم بصيغة YYYY-MM-DD. */
export function DateRange({
  from,
  to,
  onChange,
  labels,
}: {
  from: string;
  to: string;
  onChange: (range: { from: string; to: string }) => void;
  labels: { from: string; to: string };
}) {
  const fromId = useId();
  const toId = useId();
  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="flex flex-col gap-1.5">
        <label htmlFor={fromId} className="text-label font-semibold">{labels.from}</label>
        <input id={fromId} type="date" className={control} value={from} max={to} onChange={(e) => e.target.value && onChange({ from: e.target.value, to })} />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={toId} className="text-label font-semibold">{labels.to}</label>
        <input id={toId} type="date" className={control} value={to} min={from} onChange={(e) => e.target.value && onChange({ from, to: e.target.value })} />
      </div>
    </div>
  );
}

/** رسم أعمدة أفقي بسيط بدون مكتبة (للسلاسل اليومية). */
export function BarList({ items, format }: { items: { label: string; value: number }[]; format: (v: number) => string }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="flex flex-col gap-1.5">
      {items.map((i, n) => (
        <li key={i.label} className="grid grid-cols-[6rem_1fr_auto] items-center gap-3 text-label">
          <span className="text-muted tabular-nums">{i.label}</span>
          <span className="h-3 rounded-xs bg-surface-muted">
            <span className="ms-bar-grow block h-3 rounded-xs bg-brand" style={{ width: `${(i.value / max) * 100}%`, ["--i" as string]: n }} />
          </span>
          <span className="tabular-nums">{format(i.value)}</span>
        </li>
      ))}
    </ul>
  );
}
