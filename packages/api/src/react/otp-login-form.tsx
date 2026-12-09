"use client";

import { Button, Input } from "@masafa/ui";
import { normalizeEgyptPhone } from "@masafa/utils";
import { ChevronRight, MessageSquare, ShieldAlert } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useApi } from "./api-provider";

export interface SupportContact { phone?: string | null; whatsapp?: string | null; email?: string | null }

/** رابط التواصل مع الدعم: واتساب ثم الهاتف ثم الإيميل. */
export function supportHref(s?: SupportContact | null): string | null {
  if (!s) return null;
  if (s.whatsapp) return `https://wa.me/${s.whatsapp.replace(/\D/g, "")}`;
  if (s.phone) return `tel:${s.phone}`;
  if (s.email) return `mailto:${s.email}`;
  return null;
}

/** +20 10 •••• 5678 */
function maskPhone(p: string) {
  const m = /^\+20(\d{2})\d*(\d{4})$/.exec(p);
  return m ? `+20 ${m[1]} •••• ${m[2]}` : p;
}
const toLatin = (v: string) => v.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/\D/g, "");
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** ستة مربعات للرمز (التصميم W03)، تقبل اللصق والأرقام العربية. */
function CodeBoxes({ value, onChange, label, invalid }: { value: string; onChange: (v: string) => void; label: string; invalid?: boolean }) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const set = (i: number, raw: string) => {
    const digits = toLatin(raw);
    if (digits.length > 1) {
      const next = (value.slice(0, i) + digits).slice(0, 6);
      onChange(next);
      refs.current[Math.min(next.length, 5)]?.focus();
      return;
    }
    const arr = value.padEnd(6, " ").split("");
    arr[i] = digits || " ";
    onChange(arr.join("").replace(/\s+$/, "").replace(/ /g, ""));
    if (digits && i < 5) refs.current[i + 1]?.focus();
  };
  return (
    <div role="group" aria-label={label} dir="ltr" className="flex justify-between gap-2">
      {Array.from({ length: 6 }, (_, i) => (
        <input
          key={i}
          ref={(el) => { refs.current[i] = el; }}
          aria-label={`${label} ${i + 1}`}
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          autoFocus={i === 0}
          maxLength={i === 0 ? 6 : 1}
          value={value[i] ?? ""}
          aria-invalid={invalid || undefined}
          onChange={(e) => set(i, e.target.value)}
          onKeyDown={(e) => { if (e.key === "Backspace" && !value[i] && i > 0) { onChange(value.slice(0, i - 1)); refs.current[i - 1]?.focus(); } }}
          className="size-[52px] rounded-[12px] bg-white text-center text-[22px] font-bold tabular-nums shadow-[0_6px_16px_rgba(0,0,0,.06)] outline-none ring-[var(--ms-mint-700)] focus:ring-2 aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-[var(--ms-danger,#B91C1C)]"
        />
      ))}
    </div>
  );
}

/**
 * دخول بالجوال + رمز OTP (التصميم W01–W04). الرموز تُحفظ في كوكيز httpOnly عبر /api/session/verify.
 * بعد محاولات خاطئة كثيرة (OTP_LOCKED / OTP_LIMIT_REACHED) تظهر شاشة الإيقاف المؤقت مع التواصل مع الدعم.
 */
export function OtpLoginForm({ onSuccess, support }: { onSuccess: () => void; support?: SupportContact | null }) {
  const t = useTranslations("auth");
  const { mock } = useApi();
  const locale = useLocale();
  const headers = { "Content-Type": "application/json", "Accept-Language": locale };
  const [step, setStep] = useState<"phone" | "code" | "locked">("phone");
  const [phoneInput, setPhoneInput] = useState("");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [resendAt, setResendAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const help = supportHref(support);

  useEffect(() => {
    if (step === "phone") return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [step]);

  const fail = async (res: Response, fallback: string) => {
    const body = (await res.json().catch(() => ({}))) as { code?: string; details?: { retryAfterS?: number }; retryAfterS?: number };
    if (res.status === 429 && (body.code === "OTP_LOCKED" || body.code === "OTP_LIMIT_REACHED")) {
      setStep("locked");
      return;
    }
    const wait = body.details?.retryAfterS ?? body.retryAfterS;
    if (res.status === 429 && wait) setResendAt(Date.now() + wait * 1000);
    setError(res.status === 429 ? t("tooMany") : res.status === 403 ? t("notAllowed") : res.status === 401 ? t("wrongCode") : fallback);
  };

  const sendCode = async () => {
    const normalized = normalizeEgyptPhone(phoneInput);
    if (!normalized) return setError(t("invalidPhone"));
    setError(undefined);
    if (mock) return onSuccess();
    setBusy(true);
    try {
      const res = await fetch("/api/session/otp", { method: "POST", headers, body: JSON.stringify({ phone: normalized }) });
      if (!res.ok) return fail(res, t("invalidPhone"));
      const body = (await res.json().catch(() => ({}))) as { resendAfterS?: number };
      setPhone(normalized);
      setCode("");
      setResendAt(Date.now() + (body.resendAfterS ?? 60) * 1000);
      setStep("code");
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    if (!/^\d{6}$/.test(code)) return setError(t("invalidCode"));
    setError(undefined);
    setBusy(true);
    try {
      const res = await fetch("/api/session/verify", { method: "POST", headers, body: JSON.stringify({ phone, code }) });
      if (!res.ok) return fail(res, t("wrongCode"));
      onSuccess();
    } finally {
      setBusy(false);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void (step === "phone" ? sendCode() : verify());
  };
  const waitS = Math.max(0, Math.ceil((resendAt - now) / 1000));
  const back = () => { setStep("phone"); setCode(""); setError(undefined); };

  if (step === "locked")
    return (
      <div className="flex flex-col gap-4" role="alert">
        <span className="grid size-[72px] place-items-center self-start rounded-full bg-[#FEE2E2] text-[#B91C1C]"><ShieldAlert className="size-7" aria-hidden /></span>
        <h1 className="text-[26px] font-bold">{t("lockedTitle")}</h1>
        <p className="text-[14px] leading-7 text-muted">
          {waitS > 0 ? t.rich("lockedWait", { time: mmss(waitS), b: (c) => <b className="text-text tabular-nums">{c}</b> }) : t("lockedBody")}
        </p>
        {help && (
          <a href={help} target="_blank" rel="noreferrer" className="ms-glass inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full text-[15px] font-semibold text-text">
            <MessageSquare className="size-[18px]" aria-hidden />{t("contactSupport")}
          </a>
        )}
        <Button variant="link" className="self-center" disabled={waitS > 0} onClick={back}>{t("newCode")}</Button>
      </div>
    );

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      {step === "phone" ? (
        <>
          <div className="flex flex-col gap-1">
            <h1 className="text-[26px] font-bold">{t("title")}</h1>
            <p className="text-[14px] text-muted">{t("subtitle")}</p>
          </div>
          <Input
            label={t("phone")}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            dir="ltr"
            placeholder={t("phoneHint")}
            value={phoneInput}
            onChange={(e) => setPhoneInput(e.target.value)}
            error={error}
            autoFocus
          />
        </>
      ) : (
        <>
          <button type="button" onClick={back} className="flex items-center gap-1 self-start text-[13px] text-link underline underline-offset-4">
            <ChevronRight className="size-4 ltr:rotate-180" aria-hidden />{t("changePhone")}
          </button>
          <div className="flex flex-col gap-1">
            <h1 className="text-[26px] font-bold">{t("codeTitle")}</h1>
            <p className="text-[14px] text-muted">{t("codeSent", { phone: maskPhone(phone) })}</p>
          </div>
          <CodeBoxes label={t("code")} value={code} onChange={(v) => { setCode(v); setError(undefined); }} invalid={Boolean(error)} />
          {error && <p role="alert" className="text-label text-danger">{error}</p>}
          <p className="text-[13px] text-muted">
            {waitS > 0 ? (
              t.rich("resendIn", { time: mmss(waitS), b: (c) => <b className="tabular-nums text-text">{c}</b> })
            ) : (
              <button type="button" className="text-link underline underline-offset-4" disabled={busy} onClick={() => void sendCode()}>{t("resend")}</button>
            )}
          </p>
        </>
      )}
      <Button type="submit" size="lg" disabled={busy} className="mt-1 w-full">
        {step === "phone" ? t("sendCode") : t("verify")}
      </Button>
    </form>
  );
}
