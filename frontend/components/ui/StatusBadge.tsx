"use client";

import { useLanguage } from "@/lib/i18n/language";
import { COMMON } from "@/lib/i18n/common";

export function StatusBadge({ active }: { active: boolean }) {
  const t = COMMON[useLanguage()];
  return (
    <span
      data-testid="status"
      className={`badge ${active ? "tone-success" : "tone-neutral"}`}
    >
      {active ? t.active : t.inactive}
    </span>
  );
}
