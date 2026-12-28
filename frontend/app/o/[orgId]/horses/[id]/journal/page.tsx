import Link from "next/link";

import { CONTROL, FILTER_LABEL } from "@/components/ui/controls";
import { ListFilters } from "@/components/ui/ListFilters";
import { Pagination } from "@/components/ui/Pagination";
import { JournalTable } from "@/features/journal/JournalTable";
import { NewJournalEntry } from "@/features/journal/NewJournalEntry";
import { readActiveRole } from "@/lib/active-role";
import type { Horse, JournalSummary, Organization } from "@/lib/api/types";
import { backendQuery, listHref, pageOf, parseListParams, sortHref } from "@/lib/list-params";
import { canUseJournal } from "@/lib/roles";
import { requireUuid, serverRead } from "@/lib/server-api";
import { SECONDARY_LINK } from "@/components/ui/Button";
import { orgLanguage } from "@/lib/i18n/server";
import { JOURNAL } from "@/lib/i18n/journal";

const SORTS = ["number", "visit", "by", "status", "marks", "follow_up"] as const;

/** The horse's journal as a table like the other lists: sortable columns, a date range, 25 to a page. Accountants and viewers have no access. */
export default async function JournalPage({
  params,
  searchParams,
}: {
  params: Promise<{ orgId: string; id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { orgId, id } = await params;
  const horseId = requireUuid(id);
  const base = `/o/${orgId}/horses/${horseId}`;
  const role = await readActiveRole(orgId);
  const t = JOURNAL[await orgLanguage(orgId)];
  if (!canUseJournal(role)) {
    return (
      <div className="flex flex-col gap-2" data-testid="journal-not-allowed">
        <h1 className="text-[28px] leading-tight font-semibold tracking-tight">{t.title}</h1>
        <p>{t.noAccess}</p>
        <Link href={base} className={`${SECONDARY_LINK} self-start`}>
          {t.backToHorse}
        </Link>
      </div>
    );
  }

  const list = parseListParams(await searchParams, [], [], { date_from: "date", date_to: "date" }, SORTS);
  const journalBase = `${base}/journal`;
  const [horse, organization, rows] = await Promise.all([
    serverRead<Horse>(orgId, `/api/horses/${horseId}`),
    serverRead<Organization>(orgId, "/api/organization"),
    serverRead<JournalSummary[]>(orgId, `/api/horses/${horseId}/journal`, backendQuery(list)),
  ]);
  const { rows: entries, hasNext } = pageOf(rows);
  const filtered = Object.keys(list.extra).length > 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-[28px] leading-tight font-semibold tracking-tight">{t.titleFor(horse.name)}</h1>
        <Link href={base} className={SECONDARY_LINK}>
          {t.backToHorse}
        </Link>
      </div>
      <NewJournalEntry horseId={horse.id} />

      <div className="panel flex flex-col gap-4">
        <ListFilters action={journalBase} params={list} activeStatus={false}>
          <label className={FILTER_LABEL}>
            {t.from}
            <input type="date" name="date_from" defaultValue={list.extra.date_from ?? ""} className={CONTROL} />
          </label>
          <label className={FILTER_LABEL}>
            {t.to}
            <input type="date" name="date_to" defaultValue={list.extra.date_to ?? ""} className={CONTROL} />
          </label>
        </ListFilters>

        {entries.length === 0 ? (
          <p data-testid="empty">{filtered ? t.nonePeriod : t.none}</p>
        ) : (
          <JournalTable
            orgId={orgId}
            horseId={horseId}
            entries={entries}
            timeZone={organization.timezone}
            sort={{ current: list.sort, dir: list.dir, hrefs: Object.fromEntries(SORTS.map((key) => [key, sortHref(journalBase, list, key)])) }}
          />
        )}
        <Pagination page={list.page} hasNext={hasNext} hrefFor={(page) => listHref(journalBase, list, { page })} />
      </div>
    </div>
  );
}
