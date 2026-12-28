
import { InvoiceCreateForm } from "@/features/invoices/InvoiceCreateForm";
import type { Invoiceable } from "@/lib/api/types";
import { requireCredential } from "@/lib/auth/credential";
import { backendQuery, pageOf, parseListParams, sortHref } from "@/lib/list-params";
import { getMemberships } from "@/lib/orgs";
import { canMutateInvoices } from "@/lib/roles";
import { serverRead } from "@/lib/server-api";
import { Notice } from "@/components/ui/Notice";
import { orgLanguage } from "@/lib/i18n/server";
import { INVOICES } from "@/lib/i18n/invoices";

const SORTS = ["number", "date", "customer", "currency", "lines", "net", "vat", "gross"] as const;

/**
 * Create a draft invoice from completed transactions. What can be chosen is whatever
 * GET /api/invoiceable-transactions lists for THIS organization (completed, with a currency, on no
 * invoice). The customer filter is the backend's own; paging keeps the selection.
 */
export default async function NewInvoicePage({
  params,
  searchParams,
}: {
  params: Promise<{ orgId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { orgId } = await params;
  const t = INVOICES[await orgLanguage(orgId)].page;
  const list = parseListParams(await searchParams, [], ["customer_id"], {}, SORTS);
  const base = `/o/${orgId}/invoices/new`;
  // Sorted by the backend (the list is paged); the form gets the heading links.
  const sort = { sort: list.sort, dir: list.dir, hrefs: Object.fromEntries(SORTS.map((key) => [key, sortHref(base, list, key)])) };
  const credential = await requireCredential(`/o/${orgId}`);
  const [rows, memberships] = await Promise.all([
    serverRead<Invoiceable[]>(orgId, "/api/invoiceable-transactions", backendQuery({ ...list, q: "" })),
    getMemberships(credential),
  ]);
  const role = memberships.status === "ok" ? memberships.memberships.find((membership) => membership.id === orgId)?.role : undefined;
  const { rows: eligible, hasNext } = pageOf(rows);
  const canMutate = canMutateInvoices(role);

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-[28px] leading-tight font-semibold tracking-tight">{t.newTitle}</h1>
      {canMutate ? (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">{t.choose}</p>
      ) : (
        <Notice testId="read-only">{t.readOnly}</Notice>
      )}
      <InvoiceCreateForm key={orgId} rows={eligible} hasNext={hasNext} base={base} page={list.page} sort={sort} customerFilter={list.refs.customer_id ?? null} canMutate={canMutate} />
    </div>
  );
}
