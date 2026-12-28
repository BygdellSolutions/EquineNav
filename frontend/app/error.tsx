"use client";

import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { useLanguage } from "@/lib/i18n/language";
import { PUBLIC } from "@/lib/i18n/public";

/** Errors thrown outside a page: the shell/layout itself (for example the backend is down). */
export default function RootError({ reset }: { error: Error; reset: () => void }) {
  const t = PUBLIC[useLanguage()];
  return (
    <main className="mx-auto flex max-w-xl flex-col items-start gap-3 p-8">
      <h1 className="text-[28px] leading-tight font-semibold tracking-tight">{t.wentWrong}</h1>
      <Notice tone="error" testId="app-error">{t.couldNotLoad}</Notice>
      <Button onClick={() => reset()}>{t.tryAgain}</Button>
    </main>
  );
}
