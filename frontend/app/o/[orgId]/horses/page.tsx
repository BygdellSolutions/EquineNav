import Link from "next/link";

import { PRIMARY_LINK } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ListFilters } from "@/components/ui/ListFilters";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/ui/Pagination";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { SortHeader } from "@/components/ui/SortHeader";
import { CustomerFilter } from "@/features/customers/CustomerFilter";
import { HorseStamps } from "@/features/horses/HorseStamps";
import { readActiveRole } from "@/lib/active-role";
import type { Customer, CustomerRef, Horse, LoyaltyStatus } from "@/lib/api/types";
import { backendQuery, listHref, sortHref, pageOf, parseListParams } from "@/lib/list-params";
import { canWriteRecords } from "@/lib/roles";
import { serverRead, serverReadOrNull } from "@/lib/server-api";
import { orgLanguage } from "@/lib/i18n/server";
import { HORSES } from "@/lib/i18n/horses";
import type { Language } from "@/lib/i18n/types";
import { COMMON } from "@/lib/i18n/common";

const SORTS = ["number", "name", "owner", "stable", "birth_year", "sex", "breed", "active"] as const;

const REFS = ["owner_customer_id", "stable_customer_id"] as const;

/** Name of the customer chosen in a filter. A foreign and a random id are both unknown, and look the same. */
async function filterEntity(orgId: string, id: string | undefined, language: Language) {
  if (id === undefined) return null;
  const customer = await serverReadOrNull<Customer>(orgId, `/api/customers/${id}`);
  return customer === null ? { id, label: HORSES[language].unknownCustomer } : { id, label: customer.name, inactive: !customer.active };
}

function CustomerLink({ orgId, customer, inactive }: { orgId: string; customer: CustomerRef | null; inactive: string }) {
  if (customer === null) return null;
  return (
    <>
      <Link href={`/o/${orgId}/customers/${customer.id}`} className="underline">
        {customer.name}
      </Link>
      {!customer.active && <span className="ml-1 text-xs text-zinc-500">{inactive}</span>}
    </>
  );
}

export default async function HorsesPage({
  params,
  searchParams,
}: {
  params: Promise<{ orgId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { orgId } = await params;
  const language = await orgLanguage(orgId);
  const t = HORSES[language];
  const inactive = COMMON[language].inactiveSuffix;
  const canWrite = canWriteRecords(await readActiveRole(orgId));
  const list = parseListParams(await searchParams, [], REFS, {}, SORTS);
  const [rows, owner, stable] = await Promise.all([
    serverRead<Horse[]>(orgId, "/api/horses", backendQuery(list)),
    filterEntity(orgId, list.refs.owner_customer_id, language),
    filterEntity(orgId, list.refs.stable_customer_id, language),
  ]);
  const { rows: horses, hasNext } = pageOf(rows);
  const cards = horses.length
    ? await serverRead<{ subject_id: string; cards: LoyaltyStatus["cards"] }[]>(orgId, "/api/loyalty/subjects/horse", `?${new URLSearchParams(horses.map((horse) => ["id", horse.id]))}`)
    : [];
  const cardsByHorse = new Map(cards.map((row) => [row.subject_id, row.cards]));
  const base = `/o/${orgId}/horses`;
  const filtered = list.q !== "" || list.active !== "all" || Object.keys(list.refs).length > 0;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={t.title}
        description={t.description}
        actions={
        canWrite && (
          <Link href={`${base}/new`} className={PRIMARY_LINK} data-testid="new-horse">
            {t.new}
          </Link>
        )
        }
      />

      <div className="panel flex flex-col gap-4">
        <ListFilters action={base} params={list}>
          <CustomerFilter key={`owner-${list.refs.owner_customer_id ?? ""}`} name="owner_customer_id" label={t.columns.owner} initial={owner} />
          <CustomerFilter key={`stable-${list.refs.stable_customer_id ?? ""}`} name="stable_customer_id" label={t.columns.stable} initial={stable} />
        </ListFilters>

        {horses.length === 0 ? (
          <EmptyState
            title={filtered ? t.noneMatch : t.none}
            hint={filtered ? t.noneMatchHint : t.noneHint}
            action={!filtered && canWrite ? <Link href={`${base}/new`} className={PRIMARY_LINK}>{t.addFirst}</Link> : undefined}
          />
        ) : (
          <div className="overflow-x-auto">
            <table data-testid="horses-table" className="w-full max-w-5xl text-left text-sm whitespace-nowrap">
              <thead>
                <tr className="border-b border-zinc-300 dark:border-zinc-700">
                  <SortHeader label={t.columns.number} sortKey="number" current={list.sort} dir={list.dir} href={sortHref(base, list, "number")} align="right" />
                  <SortHeader label={t.columns.name} sortKey="name" current={list.sort} dir={list.dir} href={sortHref(base, list, "name")} />
                  <SortHeader label={t.columns.owner} sortKey="owner" current={list.sort} dir={list.dir} href={sortHref(base, list, "owner")} />
                  <SortHeader label={t.columns.stable} sortKey="stable" current={list.sort} dir={list.dir} href={sortHref(base, list, "stable")} />
                  <SortHeader label={t.columns.birthYear} sortKey="birth_year" current={list.sort} dir={list.dir} href={sortHref(base, list, "birth_year")} />
                  <SortHeader label={t.columns.sex} sortKey="sex" current={list.sort} dir={list.dir} href={sortHref(base, list, "sex")} />
                  <SortHeader label={t.columns.breed} sortKey="breed" current={list.sort} dir={list.dir} href={sortHref(base, list, "breed")} />
                  <th scope="col" className="py-1 pr-4 font-medium">
                    {t.loyalty.title}
                  </th>
                  <SortHeader label={t.columns.status} sortKey="active" current={list.sort} dir={list.dir} href={sortHref(base, list, "active")} last />
                </tr>
              </thead>
              <tbody>
                {horses.map((horse) => (
                  <tr key={horse.id} data-testid="horse-row" className="border-b border-zinc-200 dark:border-zinc-800">
                    <td className="py-1 pr-4 text-right" data-testid="record-number">
                      {horse.number}
                    </td>
                    <td className="py-1 pr-4">
                      <Link href={`${base}/${horse.id}`} className="underline">
                        {horse.name}
                      </Link>
                    </td>
                    <td className="py-1 pr-4" data-testid="horse-owner">
                      <CustomerLink orgId={orgId} customer={horse.owner} inactive={inactive} />
                    </td>
                    <td className="py-1 pr-4" data-testid="horse-stable">
                      <CustomerLink orgId={orgId} customer={horse.stable} inactive={inactive} />
                    </td>
                    <td className="py-1 pr-4">{horse.birth_year}</td>
                    <td className="py-1 pr-4">{horse.sex && t.sexShown[horse.sex]}</td>
                    <td className="py-1 pr-4">{horse.breed}</td>
                    <td className="py-1 pr-4" data-testid="horse-stamps">
                      <HorseStamps cards={cardsByHorse.get(horse.id)} language={language} />
                    </td>
                    <td className="py-1">
                      <StatusBadge active={horse.active} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Pagination page={list.page} hasNext={hasNext} hrefFor={(page) => listHref(base, list, { page })} />
      </div>
    </div>
  );
}
