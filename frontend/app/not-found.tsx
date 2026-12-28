"use client";

import { useLanguage } from "@/lib/i18n/language";
import { PUBLIC } from "@/lib/i18n/public";

/**
 * One generic 404 for everything: a malformed id, a nonexistent organization and an
 * organization that belongs to someone else are indistinguishable by design.
 */
export default function NotFound() {
  const t = PUBLIC[useLanguage()];
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-3 p-8">
      <h1 className="text-[28px] leading-tight font-semibold tracking-tight" data-testid="not-found">{t.notFound}</h1>
      <p>{t.notFoundText}</p>
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/" className="underline">{t.toOrganizations}</a>
    </main>
  );
}
