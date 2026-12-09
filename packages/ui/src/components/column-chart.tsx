"use client";

/** أعمدة رأسية: الحالي بالنعناعي والباقي رمادي، والمحور كل عمودين. */
export function ColumnChart({ points, highlight, highlightLast, format }: { points: { label: string; value: number }[]; highlight?: number; highlightLast?: boolean; format: (n: number) => string }) {
  const max = Math.max(1, ...points.map((p) => p.value));
  return (
    <div className="flex h-52 items-end gap-1.5" role="img" aria-label={points.map((p) => `${p.label}: ${format(p.value)}`).join("، ")}>
      {points.map((p, i) => {
        const on = highlight != null ? Number(p.label) === highlight : highlightLast && i === points.length - 1;
        return (
          <div key={p.label + i} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" title={`${p.label}: ${format(p.value)}`}>
            <div className={`w-full max-w-7 rounded-t-[6px] ${on ? "bg-[var(--ms-mint-500)]" : "bg-black/15"}`} style={{ height: `${Math.max(2, (p.value / max) * 100)}%` }} />
            <span className={`text-[10px] tabular-nums text-muted ${points.length > 14 && i % 2 ? "invisible" : ""}`}>{p.label}</span>
          </div>
        );
      })}
    </div>
  );
}

