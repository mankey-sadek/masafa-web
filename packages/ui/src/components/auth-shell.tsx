import type { ReactNode } from "react";

/**
 * شاشات الدخول (التصميم W01–W05): نصف للنموذج على خلفية نعناعية فاتحة، ونصف أسود للعلامة
 * (الشعار، اسم اللوحة، وصف قصير، خطوط السرعة). على الجوال يظهر النموذج فقط وفوقه الشعار.
 */
export function AuthShell({ brand, title, subtitle, children }: { brand: string; title: string; subtitle: string; children: ReactNode }) {
  const logo = (
    <span className="flex items-center gap-2.5">
      <span aria-hidden className="grid size-11 place-items-center rounded-[12px] bg-[var(--ms-mint-500)] text-[20px] font-bold text-black">م</span>
      <span className="text-[20px] font-bold">{brand}</span>
    </span>
  );
  return (
    <main className="grid min-h-dvh lg:grid-cols-2">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-[#111111] p-14 text-white lg:flex" aria-label={title}>
        {logo}
        <div className="flex flex-col gap-3">
          <h2 className="text-[40px] font-bold leading-tight">{title}</h2>
          <p className="text-[15px] text-white/75">{subtitle}</p>
        </div>
        <p className="text-caption text-white/55">© {brand}</p>
        <svg aria-hidden className="absolute end-0 top-1/2 -translate-y-1/2 rtl:-scale-x-100" width="120" height="40" viewBox="0 0 120 40">
          {[[34, 0, 66], [0, 16, 36], [72, 16, 46], [0, 32, 16], [42, 32, 56]].map(([x, y, w], i) => (
            <rect key={i} x={x} y={y} width={w} height="5" rx="2.5" fill="#34D399" />
          ))}
        </svg>
      </aside>
      <section className="flex flex-col items-center justify-center bg-[var(--ms-mint-50,#ECFDF5)] px-6 py-10">
        <div className="mb-8 lg:hidden">{logo}</div>
        <div className="ms-screen-enter w-full max-w-[400px]">{children}</div>
      </section>
    </main>
  );
}
