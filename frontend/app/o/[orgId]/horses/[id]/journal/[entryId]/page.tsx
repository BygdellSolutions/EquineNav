import Link from "next/link";

import { JournalEditor } from "@/features/journal/JournalEditor";
import { JournalEntryView } from "@/features/journal/JournalEntryView";
import { readActiveRole } from "@/lib/active-role";
import type { Horse, JournalEntry, Organization } from "@/lib/api/types";
import { canUseJournal } from "@/lib/roles";
import { requireUuid, serverRead } from "@/lib/server-api";
import { SECONDARY_LINK } from "@/components/ui/Button";
import { orgLanguage } from "@/lib/i18n/server";
import { JOURNAL } from "@/lib/i18n/journal";

/** One journal entry: the editor while it is a draft someone may change, otherwise the frozen entry with its corrections. */
export default async function JournalEntryPage({ params }: { params: Promise<{ orgId: string; id: string; entryId: string }> }) {
  const { orgId, id, entryId } = await params;
  const horseId = requireUuid(id);
  const base = `/o/${orgId}/horses/${horseId}`;
  const t = JOURNAL[await orgLanguage(orgId)];
  if (!canUseJournal(await readActiveRole(orgId))) {
    return (
      <div className="flex flex-col gap-2" data-testid="journal-not-allowed">
        <p>{t.noAccess}</p>
        <Link href={base} className={`${SECONDARY_LINK} self-start`}>
          {t.backToHorse}
        </Link>
      </div>
    );
  }
  const [horse, organization, entry] = await Promise.all([
    serverRead<Horse>(orgId, `/api/horses/${horseId}`),
    serverRead<Organization>(orgId, "/api/organization"),
    serverRead<JournalEntry>(orgId, `/api/horses/${horseId}/journal/${requireUuid(entryId)}`),
  ]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-[28px] leading-tight font-semibold tracking-tight">
          {t.entryTitle(entry.number, horse.name)}
          {entry.status === "draft" && <span className="badge tone-warning ml-2 align-middle">{t.draft}</span>}
        </h1>
        <Link href={`${base}/journal`} className={SECONDARY_LINK}>
          {t.allEntries}
        </Link>
      </div>
      {entry.status === "draft" && entry.can_change ? (
        <JournalEditor key={`${entry.id}-${entry.version}`} entry={entry} />
      ) : (
        <>
          {entry.status === "draft" && (
            <p data-testid="draft-readonly" className="text-sm text-zinc-600">
              {t.draftBy(entry.created_by_name)}
            </p>
          )}
          <JournalEntryView entry={entry} timeZone={organization.timezone} />
        </>
      )}
    </div>
  );
}
