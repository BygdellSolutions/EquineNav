"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { usePreAuth } from "@/features/auth/use-pre-auth";
import { PRE_AUTH_HEADER, isToken } from "@/lib/auth/cookies";
import { useLanguage } from "@/lib/i18n/language";
import { AUTH } from "@/lib/i18n/auth";

/**
 * Set a password (and, for a new account, the person's own name) with a single-use setup link (`/setup#<token>`): the first user, or recovery.
 *
 * The link secret lives in the URL FRAGMENT, which is never sent to a server. This page reads it ONCE, at once
 * removes it from the address and the history (`history.replaceState`), keeps it only in a ref (not in state,
 * not in any storage, not in the URL), never shows it again, and sends it only in the body of the POST. A
 * request the server cannot use (a weak password) keeps the link; an invalid, used or expired link is dropped
 * and reported with one generic message.
 */
export function SetupForm() {
  const all = AUTH[useLanguage()];
  const t = all.setup;
  const preAuth = usePreAuth();
  const token = useRef<string | null>(null);
  const [hasLink, setHasLink] = useState<boolean | null>(null);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  // A new account's link is `/setup?new#<token>`; recovery of a named account does not ask again. The backend
  // decides either way: if it still needs a name, its answer shows the field.
  // (Read once on the client; nothing renders before the effect below has run, so the server's `false` is never shown.)
  const [askName, setAskName] = useState(() => typeof window !== "undefined" && new URLSearchParams(window.location.search).has("new"));

  useEffect(() => {
    // Take a new link from the fragment. Opening another link in the SAME tab only changes the fragment (no page
    // load), so this runs again on `hashchange`. An empty fragment means there is nothing new (also the case right
    // after we removed it).
    function capture(): boolean {
      const fragment = window.location.hash.replace(/^#/, "");
      if (fragment === "") return false;
      token.current = isToken(fragment) ? fragment : null;
      // Remove the secret from the address bar and the history immediately, before anything else happens.
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
      setMessage(null);
      setHasLink(token.current !== null);
      return true;
    }
    if (!capture()) setHasLink(token.current !== null); // (React may run this effect twice in development)
    window.addEventListener("hashchange", capture);
    return () => window.removeEventListener("hashchange", capture);
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const secret = preAuth.current();
    const link = token.current;
    if (secret === null || link === null) return;
    const form = new FormData(event.currentTarget);
    const name = askName ? String(form.get("name") ?? "").trim() : undefined;
    const password = String(form.get("password") ?? "");
    if (password !== String(form.get("confirm") ?? "")) {
      setMessage(all.mismatch);
      return;
    }
    setWorking(true);
    setMessage(null);
    try {
      const response = await fetch("/api/auth/setup", {
        method: "POST",
        headers: { "content-type": "application/json", [PRE_AUTH_HEADER]: secret },
        body: JSON.stringify({ token: link, name, password }),
        credentials: "same-origin",
        cache: "no-store",
      });
      if (response.ok) {
        token.current = null;
        // A full page load on purpose: every server component must see the new session.
        const answer = (await response.json().catch(() => undefined)) as { next?: unknown } | undefined;
        window.location.assign(answer?.next === "/login?notice=password-set" ? answer.next : "/");
        return;
      }
      const body = (await response.json().catch(() => undefined)) as { detail?: { code?: string; message?: string } } | undefined;
      if (response.status === 400) {
        token.current = null; // an invalid, used or expired link cannot be retried
        setHasLink(false);
      } else if (response.status === 422 && body?.detail?.code === "name_required") {
        setAskName(true);
        setMessage(t.enterName);
      } else if (response.status === 422) setMessage(body?.detail?.message ?? all.unacceptable);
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

  if (hasLink === null) return null;
  if (!hasLink) {
    return (
      <Notice tone="error" testId="setup-invalid">
        {t.invalid}
      </Notice>
    );
  }
  return (
    <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-3" data-testid="setup-form" data-ready={preAuth.ready || undefined}>
      {message && <Notice tone="error" testId="setup-error">{message}</Notice>}
      {askName && (
        <label className="flex flex-col gap-1 text-sm">
          {all.yourName}
          <input name="name" type="text" autoComplete="name" required maxLength={255} className="rounded border border-zinc-400 px-2 py-1 dark:bg-zinc-900" />
        </label>
      )}
      <label className="flex flex-col gap-1 text-sm">
        {all.newPassword}
        <input name="password" type="password" autoComplete="new-password" required className="rounded border border-zinc-400 px-2 py-1 dark:bg-zinc-900" />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        {all.repeatPassword}
        <input name="confirm" type="password" autoComplete="new-password" required className="rounded border border-zinc-400 px-2 py-1 dark:bg-zinc-900" />
      </label>
      <div>
        <Button type="submit" disabled={working || !preAuth.ready} data-testid="setup-submit">
          {working ? t.saving : t.submit}
        </Button>
      </div>
    </form>
  );
}
