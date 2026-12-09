import type { ReactNode } from "react";
import { Card } from "./card";

export interface StatCardProps {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
}

export function StatCard({ label, value, hint }: StatCardProps) {
  return (
    <Card className="flex flex-col gap-1.5">
      <span className="text-label text-muted">{label}</span>
      <span className="text-[26px] font-bold leading-tight text-text tabular-nums">{value}</span>
      {hint && <span className="text-caption text-muted">{hint}</span>}
    </Card>
  );
}
