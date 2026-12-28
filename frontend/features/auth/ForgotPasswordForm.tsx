"use client";

import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { usePreAuth } from "@/features/auth/use-pre-auth";
import { PRE_AUTH_HEADER } from "@/lib/auth/cookies";
import { useLanguage } from "@/lib/i18n/language";
import { AUTH } from "@/lib/i18n/auth";

/** Ask for a reset link by email. The confirmation never says whether the address has an account. */
export function ForgotPasswordForm() {
  const all = AUTH[useLanguage()];
  const t = all.forgot;
  const preAuth = usePreAuth();
  const [working, setWorking] = useState(false);
  const [sent, setSent] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const secret = preAuth.current();
    if (secret === null) return;
    const form = new FormData(event.currentTarget);
    setWorking(true);
    setMessage(null);
    try {
      const response = await fetch("/api/auth/password-reset", {
        method: "POST",
        headers: { "content-type": "application/json", [PRE_AUTH_HEADER]: secret },
        body: JSON.stringify({ email: String(form.get("email") ?? "") }),
        credentials: "same-origin",
        cache: "no-store",
      });
      if (response.ok) setSent(true);
      else if (response.status === 429) setMessage(all.tooMany);
      else if (response.status === 403) {
        setMessage(all.expired);
        await preAuth.refresh();
      } else setMessage(t.unavailable);
    } catch {
      setMessage(all.unreachable);
    }
    setWorking(false);
  }

  if (sent) {
    return (
      <Notice testId="forgot-sent">
        {t.sent}
      </Notice>
    );
  }
  return (
    <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-3" data-testid="forgot-form" data-ready={preAuth.ready || undefined}>
      {message && <Notice tone="error" testId="forgot-error">{message}</Notice>}
      {preAuth.failed && <Notice tone="error" testId="forgot-unavailable">{t.cannotPrepare}</Notice>}
      <label className="flex flex-col gap-1 text-sm">
        {all.email}
        <input name="email" type="email" autoComplete="username" required maxLength={320} className="rounded border border-zinc-400 px-2 py-1 dark:bg-zinc-900" />
      </label>
      <div>
        <Button type="submit" disabled={working || !preAuth.ready} data-testid="forgot-submit">
          {working ? t.sending : t.send}
        </Button>
      </div>
    </form>
  );
}
