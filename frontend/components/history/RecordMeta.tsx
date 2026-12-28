"use client";

import type { Person } from "@/lib/api/types";
import { formatDay } from "@/lib/timestamps";
import { useLanguage } from "@/lib/i18n/language";
import { HISTORY } from "@/lib/i18n/history";

interface Authored {
  created_at: string;
  updated_at: string;
  created_by: string | null;
  updated_by: string | null;
}

/** "Created … by …, last changed … by …". An author that was never recorded says so instead of guessing. */
export function RecordMeta({ record, people, timeZone }: { record: Authored; people: Person[]; timeZone: string | null }) {
  const t = HISTORY[useLanguage()];
  const name = (id: string | null) => (id === null ? t.notRecorded : (people.find((person) => person.id === id)?.name ?? t.unknownUser));
  return (
    <p className="text-sm text-zinc-500" data-testid="record-meta">
      {t.created} {formatDay(record.created_at, timeZone)} {t.by} <span data-testid="created-by">{name(record.created_by)}</span> · {t.lastChanged}{" "}
      {formatDay(record.updated_at, timeZone)} {t.by} <span data-testid="updated-by">{name(record.updated_by)}</span>
    </p>
  );
}
