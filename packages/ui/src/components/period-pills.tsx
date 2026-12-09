"use client";

import { useState } from "react";
import { FilterPill } from "./segmented";

export type PeriodRange = { from: string; to: string };
export interface PeriodOption { key: string; label: string; range: () => PeriodRange }

/**
 * فترات سريعة كبسولات (التصميم: هذا الشهر / الشهر الماضي / مخصص).
 * «مخصص» يفتح خانتي تاريخ صغيرتين بجوار الكبسولات.
 */
export function PeriodPills({
  options, value, onChange, customLabel, fromLabel, toLabel, label, defaultKey,
}: {
  options: PeriodOption[];
  value: PeriodRange;
  onChange: (r: PeriodRange) => void;
  customLabel: string;
  fromLabel: string;
  toLabel: string;
  label: string;
  defaultKey?: string;
}) {
  const match = options.find((o) => { const r = o.range(); return r.from === value.from && r.to === value.to; });
  const [custom, setCustom] = useState(!match && !defaultKey);
  const active = custom ? "custom" : (match?.key ?? defaultKey ?? "custom");
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-1.5">
      {options.map((o) => (
        <FilterPill key={o.key} selected={active === o.key} onClick={() => { setCustom(false); onChange(o.range()); }}>{o.label}</FilterPill>
      ))}
      <FilterPill selected={active === "custom"} onClick={() => setCustom(true)}>{customLabel}</FilterPill>
      {active === "custom" && (
        <span className="flex items-center gap-1.5">
          <input aria-label={fromLabel} type="date" dir="ltr" value={value.from} max={value.to} onChange={(e) => e.target.value && onChange({ ...value, from: e.target.value })} className="ms-glass-flat h-8 rounded-full px-3 text-label" />
          <input aria-label={toLabel} type="date" dir="ltr" value={value.to} min={value.from} onChange={(e) => e.target.value && onChange({ ...value, to: e.target.value })} className="ms-glass-flat h-8 rounded-full px-3 text-label" />
        </span>
      )}
    </div>
  );
}
