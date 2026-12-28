"use client";

import Link from "next/link";

import { useLanguage } from "@/lib/i18n/language";
import { COMMON } from "@/lib/i18n/common";

export function PaginationLinks({ page, previous, next }: { page: number; previous: string | null; next: string | null }) {
  const t = COMMON[useLanguage()];
  return (
    <nav aria-label={t.pages} className="flex items-center gap-4 text-sm">
      {previous !== null ? (
        <Link href={previous} rel="prev" className="underline">
          {t.previous}
        </Link>
      ) : (
        <span className="text-zinc-400">{t.previous}</span>
      )}
      <span data-testid="page-number">{t.page(page)}</span>
      {next !== null ? (
        <Link href={next} rel="next" className="underline">
          {t.next}
        </Link>
      ) : (
        <span className="text-zinc-400">{t.next}</span>
      )}
    </nav>
  );
}
