"use client";

import { useLanguage } from "@/lib/i18n/language";
import { COMMON } from "@/lib/i18n/common";

/** A yes/no value shown anywhere it is read (list column, detail, history): the same badge look as Active / Inactive. */
export function YesNo({ yes }: { yes: boolean }) {
  const t = COMMON[useLanguage()];
  return <span className={`badge ${yes ? "tone-success" : "tone-neutral"}`}>{yes ? t.yes : t.no}</span>;
}
