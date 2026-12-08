import type { BannerInput } from "@masafa/api";

const STYLE_BG: Record<string, string> = {
  MINT: "linear-gradient(135deg, #34d399 0%, #10b981 100%)",
  LIME: "linear-gradient(135deg, #bef264 0%, #34d399 100%)",
  DARK: "radial-gradient(120% 120% at 85% 10%, rgba(52,211,153,.55) 0%, #111 55%)",
};

/** معاينة حية لشريحة البنر كما تظهر في التطبيق (168px، radius 24، لمعة). */
export function BannerPreview({ b, imageUrl, locale, adLabel, compact }: { b: Partial<BannerInput>; imageUrl?: string | null; locale: string; adLabel: string; compact?: boolean }) {
  const ar = locale === "ar";
  const dark = b.style === "DARK" || b.style === "IMAGE";
  const pick = (a?: string | null, e?: string | null) => (ar ? a : e || a) || "";
  return (
    <div
      className={`ms-gloss relative flex flex-col justify-center overflow-hidden rounded-[24px] ${compact ? "h-14 w-28 p-2" : "h-[168px] w-full max-w-md p-5"}`}
      style={{ background: b.style === "IMAGE" && imageUrl ? `center/cover url(${imageUrl})` : STYLE_BG[b.style ?? "MINT"], color: dark ? "#fff" : "#111" }}
      aria-hidden={compact}
    >
      {b.sponsorStoreId && !compact && <span className="absolute end-3 top-3 rounded-full bg-black/40 px-2 text-[11px] font-semibold text-white">{adLabel}</span>}
      {!compact && pick(b.kickerAr, b.kickerEn) && <span className="text-caption font-semibold opacity-80">{pick(b.kickerAr, b.kickerEn)}</span>}
      <span className={compact ? "truncate text-[10px] font-bold" : "text-[24px] font-bold leading-tight"}>{pick(b.titleAr, b.titleEn)}</span>
      {!compact && pick(b.subtitleAr, b.subtitleEn) && <span className="text-label opacity-85">{pick(b.subtitleAr, b.subtitleEn)}</span>}
      {!compact && pick(b.ctaTextAr, b.ctaTextEn) && (
        <span className={`mt-3 inline-flex w-fit rounded-full px-4 py-1.5 text-label font-bold ${dark ? "bg-[#34d399] text-black" : "bg-black text-white"}`}>{pick(b.ctaTextAr, b.ctaTextEn)}</span>
      )}
    </div>
  );
}
