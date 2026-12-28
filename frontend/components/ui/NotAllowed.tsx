"use client";

import Link from "next/link";
import { SECONDARY_LINK } from "@/components/ui/Button";
import { useLanguage } from "@/lib/i18n/language";
import { COMMON } from "@/lib/i18n/common";

/** Shown instead of a create form to someone whose role may read but not create. */
export function NotAllowed({ what, back, backLabel }: { what: string; back: string; backLabel: string }) {
  const t = COMMON[useLanguage()];
  return (
    <div className="flex flex-col gap-2" data-testid="not-allowed">
      <p>{t.notAllowed(what)}</p>
      <Link href={back} className={`${SECONDARY_LINK} self-start`}>
        {backLabel}
      </Link>
    </div>
  );
}
