"use client";

import { Clock } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";

/** التصميم M01: عدّاد القبول على كارت الطلب الجديد (يتحدث كل ثانية). بعد الصفر يعدّ التأخير، ومفيش رفض تلقائي. */
export function AcceptTimer({ deadline, className = "text-caption" }: { deadline: string; className?: string }) {
  const t = useTranslations("merchant.drawer");
  const locale = useLocale();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const diff = Math.ceil((new Date(deadline).getTime() - now) / 1000);
  if (Number.isNaN(diff)) return null;
  const secs = Math.abs(diff);
  const two = new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-EG", { minimumIntegerDigits: 2 });
  const one = new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-EG");
  const time = `${one.format(Math.floor(secs / 60))}:${two.format(secs % 60)}`;
  return (
    <span role="timer" dir="auto" className={`flex items-center gap-1 font-semibold tabular-nums ${className} ${diff <= 60 ? "text-danger" : "text-warning"}`}>
      <Clock aria-hidden size={12} />
      {diff > 0 ? t("acceptWithin", { time }) : t("acceptLate", { time })}
    </span>
  );
}
