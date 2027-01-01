"use client";

import { useRef, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { CSRF_HEADER, readCsrfToken } from "@/lib/auth/cookies";
import type { MfaEnrollment, MfaStatus } from "@/lib/auth/own-mfa";
import { useLanguage } from "@/lib/i18n/language";
import { ACCOUNT } from "@/lib/i18n/account";
import { daysLeft, formatDay } from "@/lib/timestamps";

type Step = "idle" | "password" | "scan" | "codes" | "regenerate" | "turn-off";
type Outcome = { tone: "success" | "error"; text: string } | null;

const FIELD =
  "rounded border border-zinc-400 px-2 py-1 font-normal dark:bg-zinc-900";

export function MfaPanel({
  initial,
  mustSetUp,
  remindUntil = null,
}: {
  initial: MfaStatus;
  mustSetUp: boolean;
  remindUntil?: string | null;
}) {
  const all = ACCOUNT[useLanguage()];
  const t = all.mfa;
  const [status, setStatus] = useState<MfaStatus>(initial);
  const [step, setStep] = useState<Step>("idle");
  const [enrollment, setEnrollment] = useState<MfaEnrollment | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [codes, setCodes] = useState<string[]>([]);
  const [outcome, setOutcome] = useState<Outcome>(null);
  const [pending, setPending] = useState(false);
  const inFlight = useRef(false);

  async function call(
    path: string,
    method: "GET" | "POST",
    body?: unknown,
  ): Promise<{
    ok: boolean;
    status: number;
    data: Record<string, unknown> | null;
  }> {
    const token = readCsrfToken(document.cookie);
    const response = await fetch(path, {
      method,
      headers: {
        ...(body === undefined ? {} : { "content-type": "application/json" }),
        ...(token === null ? {} : { [CSRF_HEADER]: token }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "same-origin",
      cache: "no-store",
    });
    return {
      ok: response.ok,
      status: response.status,
      data: (await response.json().catch(() => null)) as Record<
        string,
        unknown
      > | null,
    };
  }

  function explain(result: {
    status: number;
    data: Record<string, unknown> | null;
  }) {
    const detail = result.data?.detail as { code?: unknown } | undefined;
    const code =
      typeof detail?.code === "string"
        ? detail.code
        : result.status === 429
          ? "throttled"
          : "";
    setOutcome({
      tone: "error",
      text: t.errors[code] ?? t.failed,
    });
  }

  async function run(work: () => Promise<void>) {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    setOutcome(null);
    try {
      await work();
    } catch {
      setOutcome({
        tone: "error",
        text: all.noAnswer,
      });
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }

  async function refresh() {
    const result = await call("/api/auth/mfa", "GET");
    const next = result.data?.status as MfaStatus | undefined;
    if (result.ok && next) setStatus(next);
  }

  const read = (event: FormEvent<HTMLFormElement>, name: string) =>
    String(new FormData(event.currentTarget).get(name) ?? "");

  function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = read(event, "password");
    void run(async () => {
      const result = await call("/api/auth/mfa/enroll", "POST", { password });
      const found = result.data?.enrollment as MfaEnrollment | undefined;
      if (!result.ok || !found) return explain(result);
      const { default: QRCode } = await import("qrcode");
      setQr(await QRCode.toDataURL(found.uri, { margin: 1, width: 192 }));
      setEnrollment(found);
      setStep("scan");
    });
  }

  function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = read(event, "code");
    void run(async () => {
      const result = await call("/api/auth/mfa/confirm", "POST", { code });
      const found = result.data?.recoveryCodes as string[] | undefined;
      if (!result.ok || !found) return explain(result);
      setCodes(found);
      setEnrollment(null);
      setQr(null);
      setStep("codes");
    });
  }

  function submitCode(
    event: FormEvent<HTMLFormElement>,
    path: string,
    done: (data: Record<string, unknown> | null) => void,
  ) {
    event.preventDefault();
    const code = read(event, "code");
    void run(async () => {
      const result = await call(path, "POST", { code });
      if (!result.ok) return explain(result);
      done(result.data);
    });
  }

  function regenerate(event: FormEvent<HTMLFormElement>) {
    submitCode(event, "/api/auth/mfa/recovery-codes", (data) => {
      setCodes((data?.recoveryCodes as string[] | undefined) ?? []);
      setStep("codes");
    });
  }

  function turnOff(event: FormEvent<HTMLFormElement>) {
    submitCode(event, "/api/auth/mfa/disable", () => {
      setStep("idle");
      setOutcome({ tone: "success", text: t.off });
      void refresh();
    });
  }

  function remindLater() {
    void run(async () => {
      const result = await call("/api/auth/mfa/postpone", "POST");
      if (!result.ok) return explain(result);
      // A full load: the server decides afresh what this sign-in may see.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/");
    });
  }

  async function saved() {
    setCodes([]);
    setStep("idle");
    await run(refresh);
    setOutcome({ tone: "success", text: t.on });
  }

  return (
    <div className="flex flex-col gap-3" data-testid="mfa-panel">
      {mustSetUp && !status.enabled && (
        <Notice tone="error" testId="mfa-required-notice">
          {t.mustSetUp}
        </Notice>
      )}
      {outcome && (
        <Notice
          tone={outcome.tone === "error" ? "error" : undefined}
          testId={outcome.tone === "error" ? "mfa-error" : "mfa-done"}
        >
          {outcome.text}
        </Notice>
      )}

      {step === "idle" && !status.enabled && (
        <>
          <p className="text-sm text-zinc-500">
            {t.notOn}
          </p>
          {mustSetUp && remindUntil && (
            <p className="text-sm text-zinc-500" data-testid="mfa-remind-note">
              {t.remindNote(daysLeft(remindUntil), formatDay(remindUntil, null))}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="primary"
              onClick={() => setStep("password")}
              data-testid="mfa-set-up"
            >
              {t.setUp}
            </Button>
            {mustSetUp && remindUntil && (
              <Button
                type="button"
                disabled={pending}
                onClick={remindLater}
                data-testid="mfa-remind"
              >
                {t.remind}
              </Button>
            )}
          </div>
        </>
      )}

      {step === "idle" && status.enabled && (
        <>
          <p className="text-sm" data-testid="mfa-state">
            {t.state(status.recoveryCodesLeft)}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              onClick={() => setStep("regenerate")}
              data-testid="mfa-new-codes"
            >
              {t.newCodes}
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={status.required}
              onClick={() => setStep("turn-off")}
              data-testid="mfa-turn-off"
              title={status.required ? t.errors.required : undefined}
            >
              {t.turnOff}
            </Button>
          </div>
        </>
      )}

      {step === "password" && (
        <form
          onSubmit={start}
          className="flex flex-col gap-3"
          aria-label={t.confirmPassword}
        >
          <label className="flex flex-col gap-1 text-sm font-medium">
            {t.yourPassword}
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
              className={FIELD}
              data-testid="mfa-password"
            />
          </label>
          <div className="flex gap-2">
            <Button
              type="submit"
              disabled={pending}
              data-testid="mfa-password-submit"
            >
              {t.continue}
            </Button>
            <Button
              type="button"
              disabled={pending}
              onClick={() => setStep("idle")}
            >
              {all.cancel}
            </Button>
          </div>
        </form>
      )}

      {step === "scan" && enrollment && (
        <form
          onSubmit={confirm}
          className="flex flex-col gap-3"
          aria-label={t.turnOnLabel}
        >
          <p className="text-sm">
            {t.scan}
          </p>
          {qr && (
            // eslint-disable-next-line @next/next/no-img-element -- a data URL drawn here from the otpauth link; next/image has nothing to optimise
            <img
              src={qr}
              alt={t.qrAlt}
              width={192}
              height={192}
              className="rounded border border-border bg-white"
              data-testid="mfa-qr"
            />
          )}
          <p className="text-sm">
            {t.key}{" "}
            <code className="font-mono break-all" data-testid="mfa-secret">
              {enrollment.secret}
            </code>
          </p>
          <label className="flex flex-col gap-1 text-sm font-medium">
            {t.sixDigits}
            <input
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              maxLength={64}
              className={FIELD}
              data-testid="mfa-code"
            />
          </label>
          <div className="flex gap-2">
            <Button type="submit" disabled={pending} data-testid="mfa-confirm">
              {t.turnOn}
            </Button>
            <Button
              type="button"
              disabled={pending}
              onClick={() => {
                setEnrollment(null);
                setQr(null);
                setStep("idle");
              }}
            >
              {all.cancel}
            </Button>
          </div>
        </form>
      )}

      {step === "codes" && (
        <div className="flex flex-col gap-3" data-testid="mfa-codes">
          <Notice testId="mfa-codes-notice">
            {t.saveCodes}
          </Notice>
          <ol className="grid grid-cols-1 gap-1 font-mono text-sm sm:grid-cols-2">
            {codes.map((code) => (
              <li key={code} data-testid="mfa-recovery-code">
                {code}
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              onClick={() =>
                void navigator.clipboard?.writeText(codes.join("\n"))
              }
              data-testid="mfa-copy"
            >
              {t.copy}
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={pending}
              onClick={() => void saved()}
              data-testid="mfa-saved"
            >
              {t.saved}
            </Button>
          </div>
        </div>
      )}

      {(step === "regenerate" || step === "turn-off") && (
        <form
          onSubmit={step === "regenerate" ? regenerate : turnOff}
          className="flex flex-col gap-3"
          aria-label={step === "regenerate" ? t.newCodes : t.turnOffLabel}
        >
          <label className="flex flex-col gap-1 text-sm font-medium">
            {t.currentCode}
            <input
              name="code"
              autoComplete="one-time-code"
              required
              maxLength={64}
              className={FIELD}
              data-testid="mfa-current-code"
            />
          </label>
          <div className="flex gap-2">
            <Button
              type="submit"
              variant={step === "turn-off" ? "danger" : "primary"}
              disabled={pending}
              data-testid="mfa-current-submit"
            >
              {step === "regenerate" ? t.getCodes : t.turnOff}
            </Button>
            <Button
              type="button"
              disabled={pending}
              onClick={() => setStep("idle")}
            >
              {all.cancel}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
