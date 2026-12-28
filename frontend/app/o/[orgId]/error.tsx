"use client";

import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { useLanguage } from "@/lib/i18n/language";
import { DASHBOARD } from "@/lib/i18n/dashboard";
import { COMMON } from "@/lib/i18n/common";

/** Errors thrown by a page inside the organization shell (the shell itself stays visible). */
export default function PageError({ reset }: { error: Error; reset: () => void }) {
  const language = useLanguage();
  const t = DASHBOARD[language];
  return (
    <div className="flex flex-col items-start gap-3">
      <Notice tone="error" testId="page-error">{t.pageError}</Notice>
      <Button onClick={() => reset()}>{COMMON[language].tryAgain}</Button>
    </div>
  );
}
