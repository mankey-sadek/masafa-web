"use client";

import { Button, Input } from "@masafa/ui";
import { normalizeEgyptPhone } from "@masafa/utils";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState, type FormEvent } from "react";
import { useApi } from "./api-provider";

/**
 * دخول بالجوال + رمز OTP (خدمة auth). الرموز تُحفظ في كوكيز httpOnly عبر /api/session/verify.
 * في بيئة dev يظهر الرمز في سجلات خدمة auth، وأرقام QA (+2010990xxxxx) رمزها الثابت في إعدادات البيئة.
 */
export function OtpLoginForm({ onSuccess }: { onSuccess: () => void }) {
  const t = useTranslations("auth");
  const { mock } = useApi();
  const locale = useLocale();
  const headers = { "Content-Type": "application/json", "Accept-Language": locale };
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [phoneInput, setPhoneInput] = useState("");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [resendAt, setResendAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (step !== "code") return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [step]);

  const errorFor = (status: number) => (status === 429 ? t("tooMany") : status === 403 ? t("notAllowed") : status === 401 ? t("wrongCode") : undefined);

  const sendCode = async () => {
    const normalized = normalizeEgyptPhone(phoneInput);
    if (!normalized) return setError(t("invalidPhone"));
    setError(undefined);
    if (mock) return onSuccess();
    setBusy(true);
    try {
      const res = await fetch("/api/session/otp", { method: "POST", headers, body: JSON.stringify({ phone: normalized }) });
      if (!res.ok) return setError(errorFor(res.status) ?? t("invalidPhone"));
      const body = (await res.json().catch(() => ({}))) as { resendAfterS?: number };
      setPhone(normalized);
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
      if (!res.ok) return setError(errorFor(res.status) ?? t("wrongCode"));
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

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      {step === "phone" ? (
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
      ) : (
        <>
          <p className="text-body text-muted">{t("codeSent", { phone })}</p>
          <Input
            label={t("code")}
            inputMode="numeric"
            autoComplete="one-time-code"
            dir="ltr"
            maxLength={6}
            placeholder="______"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/\D/g, ""))}
            error={error}
            autoFocus
          />
        </>
      )}
      <Button type="submit" disabled={busy} className="mt-2">
        {step === "phone" ? t("sendCode") : t("verify")}
      </Button>
      {step === "code" && (
        <div className="flex items-center justify-between text-label">
          <button type="button" className="text-link underline-offset-4 hover:underline" onClick={() => { setStep("phone"); setCode(""); setError(undefined); }}>
            {t("changePhone")}
          </button>
          {waitS > 0 ? (
            <span className="text-tertiary">{t("resendIn", { s: waitS })}</span>
          ) : (
            <button type="button" className="text-link underline-offset-4 hover:underline" disabled={busy} onClick={() => void sendCode()}>
              {t("resend")}
            </button>
          )}
        </div>
      )}
    </form>
  );
}
