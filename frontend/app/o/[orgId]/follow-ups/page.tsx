import Link from "next/link";

import { SECONDARY_LINK } from "@/components/ui/Button";
import { ListFilters } from "@/components/ui/ListFilters";
import { Pagination } from "@/components/ui/Pagination";
import { SortHeader } from "@/components/ui/SortHeader";
import { dueState } from "@/lib/status";
import { FollowUpDone } from "@/features/journal/FollowUpDone";
import { NewJournalEntry } from "@/features/journal/NewJournalEntry";
import { readActiveRole } from "@/lib/active-role";
import type { JournalSummary, Organization } from "@/lib/api/types";
import { formatShortDate } from "@/lib/dates";
import { backendQuery, listHref, pageOf, parseListParams, sortHref } from "@/lib/list-params";
import { canUseJournal } from "@/lib/roles";
import { serverRead } from "@/lib/server-api";
import { formatDay } from "@/lib/timestamps";
import { orgLanguage } from "@/lib/i18n/server";
import { JOURNAL } from "@/lib/i18n/journal";

const SORTS = ["follow_up", "horse", "owner", "visit", "by"] as const;

/** Every horse waiting for a follow-up, earliest date first. See the backend for what takes a horse off the list. */
export default async function FollowUpsPage({
  params,
  searchParams,
}: {
  params: Promise<{ orgId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { orgId } = await params;
  const base = `/o/${orgId}`;
  const language = await orgLanguage(orgId);
  const t = JOURNAL[language];
  if (!canUseJournal(await readActiveRole(orgId))) {
    return (
      <div className="flex flex-col gap-2" data-testid="journal-not-allowed">
        <h1 className="text-[28px] leading-tight font-semibold tracking-tight">{t.followUps.title}</h1>
        <p>{t.noAccess}</p>
        <Link href={base} className={`${SECONDARY_LINK} self-start`}>
          {t.backToDashboard}
        </Link>
      </div>
    );
  }

  const list = parseListParams(await searchParams, [], [], {}, SORTS);
  const listBase = `${base}/follow-ups`;
  const [organization, found] = await Promise.all([
    serverRead<Organization>(orgId, "/api/organization"),
    serverRead<JournalSummary[]>(orgId, "/api/journal/follow-ups", backendQuery(list)),
  ]);
  const { rows, hasNext } = pageOf(found);
  const heading = (label: string, key: (typeof SORTS)[number]) => <SortHeader label={label} sortKey={key} current={list.sort} dir={list.dir} href={sortHref(listBase, list, key)} />;

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-[28px] leading-tight font-semibold tracking-tight">{t.followUps.title}</h1>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">{t.followUps.explain}</p>
      <div className="panel flex flex-col gap-3">
        <ListFilters action={listBase} params={list} activeStatus={false} />
        {rows.length === 0 ? (
          <p data-testid="empty">{list.q ? t.followUps.noneMatch : t.followUps.none}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full max-w-5xl text-left text-sm">
              <thead>
                <tr className="border-b border-zinc-300 dark:border-zinc-700">
                  {heading(t.columns.followUp, "follow_up")}
                  <th className="py-1 pr-4">{t.columns.status}</th>
                  {heading(t.columns.horse, "horse")}
                  {heading(t.columns.owner, "owner")}
                  {heading(t.followUps.lastVisit, "visit")}
                  {heading(t.columns.by, "by")}
                  <th className="py-1 pr-4">{t.columns.notes}</th>
                  <th className="py-1">
                    <span className="sr-only">{t.followUps.actions}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((entry) => {
                  const state = dueState(entry.follow_up_on!, organization.today, language);
                  return (
                    <tr key={entry.id} data-testid="follow-up-row" className="border-b border-zinc-200 align-top dark:border-zinc-800">
                      <td className="py-1 pr-4 whitespace-nowrap">
                        {formatShortDate(entry.follow_up_on!, organization.today)}
                      </td>
                      <td className="py-1 pr-4 whitespace-nowrap">
                        <span className={`badge ${state.tone}`}>{state.label}</span>
                      </td>
                      <td className="py-1 pr-4">
                        <Link href={`${base}/horses/${entry.horse_id}`} className="underline">
                          {entry.horse_name}
                        </Link>
                      </td>
                      <td className="py-1 pr-4">{entry.owner_name}</td>
                      <td className="py-1 pr-4 whitespace-nowrap">
                        <Link href={`${base}/horses/${entry.horse_id}/journal/${entry.id}`} className="underline">
                          {formatDay(entry.visit_at, organization.timezone)}
                        </Link>
                      </td>
                      <td className="py-1 pr-4">{entry.practitioner_name}</td>
                      <td className="py-1 pr-4 text-zinc-700 dark:text-zinc-300">{entry.preview}</td>
                      <td className="py-1">
                        <div className="flex items-start gap-2 whitespace-nowrap">
                          <NewJournalEntry horseId={entry.horse_id} label={t.followUps.write} variant="secondary" />
                          <FollowUpDone horseId={entry.horse_id} entryId={entry.id} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={list.page} hasNext={hasNext} hrefFor={(page) => listHref(listBase, list, { page })} />
      </div>
    </div>
  );
}
