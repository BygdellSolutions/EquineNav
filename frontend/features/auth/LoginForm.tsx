"use client";

import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { usePreAuth } from "@/features/auth/use-pre-auth";
import { PRE_AUTH_HEADER } from "@/lib/auth/cookies";
import { useLanguage } from "@/lib/i18n/language";
import { AUTH } from "@/lib/i18n/auth";

export function LoginForm({ next, notice }: { next: string; notice?: string }) {
  const all = AUTH[useLanguage()];
  const t = all.login;
  const preAuth = usePreAuth();
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [challenge, setChallenge] = useState<string | null>(null);

  function arrive(body: { next?: unknown } | undefined) {
    // A full page load on purpose: every server component must see the new session.
    window.location.assign(typeof body?.next === "string" && body.next.startsWith("/") && !body.next.startsWith("//") ? body.next : "/");
  }

  function explain(status: number) {
    if (status === 429) setMessage(all.tooMany);
    else if (status === 503) setMessage(t.busy);
    else setMessage(t.unavailable);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const secret = preAuth.current();
    if (secret === null) return;
    const element = event.currentTarget; // (null after the first await)
    const form = new FormData(element);
    setWorking(true);
    setMessage(null);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json", [PRE_AUTH_HEADER]: secret },
        body: JSON.stringify({ email: String(form.get("email") ?? ""), password: String(form.get("password") ?? ""), next }),
        credentials: "same-origin",
        cache: "no-store",
      });
      if (response.ok) {
        const body = (await response.json().catch(() => undefined)) as { next?: unknown; mfa_required?: unknown; challenge?: unknown } | undefined;
        if (body?.mfa_required === true && typeof body.challenge === "string") {
          setChallenge(body.challenge);
          setWorking(false);
          return;
        }
        arrive(body);
        return;
      }
      if (response.status === 401) setMessage(t.invalid);
      else if (response.status === 403) {
        setMessage(all.expired);
        await preAuth.refresh();
      } else explain(response.status);
    } catch {
      setMessage(all.unreachable);
    }
    const password = element.elements.namedItem("password");
    if (password instanceof HTMLInputElement) password.value = "";
    setWorking(false);
  }

  async function submitCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const secret = preAuth.current();
    if (secret === null || challenge === null) return;
    const element = event.currentTarget;
    const form = new FormData(element);
    setWorking(true);
    setMessage(null);
    try {
      const response = await fetch("/api/auth/login/mfa", {
        method: "POST",
        headers: { "content-type": "application/json", [PRE_AUTH_HEADER]: secret },
        body: JSON.stringify({ challenge, code: String(form.get("code") ?? ""), next }),
        credentials: "same-origin",
        cache: "no-store",
      });
      if (response.ok) {
        arrive((await response.json().catch(() => undefined)) as { next?: unknown } | undefined);
        return;
      }
      if (response.status === 401) setMessage(t.badCode);
      else if (response.status === 403) {
        setMessage(t.expiredStartOver);
        await preAuth.refresh();
      } else explain(response.status);
    } catch {
      setMessage(all.unreachable);
    }
    const code = element.elements.namedItem("code");
    if (code instanceof HTMLInputElement) code.value = "";
    setWorking(false);
  }

  if (challenge !== null) {
    return (
      <form onSubmit={(event) => void submitCode(event)} className="flex flex-col gap-3" data-testid="mfa-form" data-ready={preAuth.ready || undefined}>
        {message && <Notice tone="error" testId="mfa-error">{message}</Notice>}
        <p className="text-sm">{t.codeIntro}</p>
        <label className="flex flex-col gap-1 text-sm">
          {t.code}
          <input name="code" type="text" inputMode="numeric" autoComplete="one-time-code" autoFocus required maxLength={64} className="rounded border border-zinc-400 px-2 py-1 dark:bg-zinc-900" />
        </label>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={working || !preAuth.ready} data-testid="mfa-submit">
            {working ? t.checking : t.continue}
          </Button>
          <Button type="button" disabled={working} onClick={() => { setChallenge(null); setMessage(null); }} data-testid="mfa-start-over">
            {t.startOver}
          </Button>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-3" data-testid="login-form" data-ready={preAuth.ready || undefined}>
      {notice && Object.hasOwn(t.notices, notice) && <Notice testId="login-notice">{t.notices[notice as keyof typeof t.notices]}</Notice>}
      {message && <Notice tone="error" testId="login-error">{message}</Notice>}
      {preAuth.failed && <Notice tone="error" testId="login-unavailable">{t.cannotPrepare}</Notice>}
      <label className="flex flex-col gap-1 text-sm">
        {all.email}
        <input name="email" type="email" autoComplete="username" required className="rounded border border-zinc-400 px-2 py-1 dark:bg-zinc-900" />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        {all.password}
        <input name="password" type="password" autoComplete="current-password" required className="rounded border border-zinc-400 px-2 py-1 dark:bg-zinc-900" />
      </label>
      <div>
        <Button type="submit" disabled={working || !preAuth.ready} data-testid="login-submit">
          {working ? t.signingIn : t.signIn}
        </Button>
      </div>
    </form>
  );
}
