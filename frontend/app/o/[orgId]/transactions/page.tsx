import Link from "next/link";

import { CONTROL, FILTER_LABEL } from "@/components/ui/controls";
import { PRIMARY_LINK } from "@/components/ui/Button";
import { DecimalText } from "@/components/ui/DecimalText";
import { EmptyState } from "@/components/ui/EmptyState";
import { ListFilters } from "@/components/ui/ListFilters";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/ui/Pagination";
import { SortHeader } from "@/components/ui/SortHeader";
import { CustomerFilter } from "@/features/customers/CustomerFilter";
import { TransactionStatusBadge } from "@/features/transactions/TransactionStatusBadge";
import { readActiveRole } from "@/lib/active-role";
import type { Customer, InvoiceStateOfOrder, TransactionSummary } from "@/lib/api/types";
import { backendQuery, listHref, sortHref, pageOf, parseListParams, type ExtraSpec } from "@/lib/list-params";
import { canWriteRecords } from "@/lib/roles";
import { serverRead, serverReadOrNull } from "@/lib/server-api";
import { orgLanguage } from "@/lib/i18n/server";
import { ORDERS } from "@/lib/i18n/orders";
import { COMMON } from "@/lib/i18n/common";

const SORTS = ["number", "date", "customer", "status", "currency", "lines", "net", "vat", "gross"] as const;

const STATUSES = ["draft", "completed", "cancelled"] as const;
const EXTRAS: Record<string, ExtraSpec> = { status: STATUSES, date_from: "date", date_to: "date" };

/**
 * Transactions with their totals as FastAPI calculated them (sums of the stored line amounts).
 * Filters live in the address; the customer filter also finds customers that were deactivated
 * since. Newest first, as the server orders them.
 */
export default async function TransactionsPage({
  params,
  searchParams,
}: {
  params: Promise<{ orgId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { orgId } = await params;
  const language = await orgLanguage(orgId);
  const t = ORDERS[language];
  const canWrite = canWriteRecords(await readActiveRole(orgId));
  const list = parseListParams(await searchParams, [], ["billing_customer_id"], EXTRAS, SORTS);
  const customerId = list.refs.billing_customer_id;
  const [rows, filterCustomer] = await Promise.all([
    serverRead<TransactionSummary[]>(orgId, "/api/transactions", backendQuery(list)),
    customerId === undefined ? null : serverReadOrNull<Customer>(orgId, `/api/customers/${customerId}`),
  ]);
  const { rows: transactions, hasNext } = pageOf(rows);
  // Where each completed order stands with invoicing (one request for the page; Sales itself does not know).
  const completed = transactions.filter((transaction) => transaction.status === "completed" && transaction.paid_at === null).map((transaction) => transaction.id);
  const invoiceStates =
    completed.length === 0 ? [] : await serverRead<InvoiceStateOfOrder[]>(orgId, "/api/invoices/by-transaction", `?${new URLSearchParams({ ids: completed.join(",") })}`);
  const invoiceOf = new Map(invoiceStates.map((entry) => [entry.transaction_id, entry.state]));
  const base = `/o/${orgId}/transactions`;
  const filtered = Object.keys(list.refs).length > 0 || Object.keys(list.extra).length > 0;
  const initialCustomer =
    customerId === undefined ? null : filterCustomer === null ? { id: customerId, label: t.unknownCustomer } : { id: customerId, label: filterCustomer.name, inactive: !filterCustomer.active };

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={t.title}
        description={t.description}
        actions={
        canWrite && (
          <Link href={`${base}/new`} className={PRIMARY_LINK} data-testid="new-transaction">
            {t.new}
          </Link>
        )
        }
      />

      <div className="panel flex flex-col gap-4">
        <ListFilters action={base} params={list} search={false} activeStatus={false}>
          <label className={FILTER_LABEL}>
            {t.columns.status}
            <select name="status" defaultValue={list.extra.status ?? ""} className={CONTROL}>
              <option value="">{t.all}</option>
              <option value="draft">{t.statuses.draft}</option>
              <option value="completed">{t.statuses.completed}</option>
              <option value="cancelled">{t.statuses.cancelled}</option>
            </select>
          </label>
          <CustomerFilter key={`customer-${customerId ?? ""}`} name="billing_customer_id" label={t.columns.customer} initial={initialCustomer} />
          <label className={FILTER_LABEL}>
            {t.from}
            <input type="date" name="date_from" defaultValue={list.extra.date_from ?? ""} className={CONTROL} />
          </label>
          <label className={FILTER_LABEL}>
            {t.to}
            <input type="date" name="date_to" defaultValue={list.extra.date_to ?? ""} className={CONTROL} />
          </label>
        </ListFilters>

        {transactions.length === 0 ? (
          <EmptyState
            title={filtered ? t.noneMatch : t.none}
            hint={filtered ? t.noneMatchHint : t.noneHint}
            action={!filtered && canWrite ? <Link href={`${base}/new`} className={PRIMARY_LINK}>{t.createFirst}</Link> : undefined}
          />
        ) : (
          <div className="overflow-x-auto">
            <table data-testid="transactions-table" className="w-full max-w-5xl text-left text-sm whitespace-nowrap">
              <thead>
                <tr className="border-b border-zinc-300 dark:border-zinc-700">
                  <SortHeader label={t.columns.number} sortKey="number" current={list.sort} dir={list.dir} href={sortHref(base, list, "number")} align="right" />
                  <SortHeader label={t.columns.date} sortKey="date" current={list.sort} dir={list.dir} href={sortHref(base, list, "date")} />
                  <SortHeader label={t.columns.customer} sortKey="customer" current={list.sort} dir={list.dir} href={sortHref(base, list, "customer")} />
                  <SortHeader label={t.columns.status} sortKey="status" current={list.sort} dir={list.dir} href={sortHref(base, list, "status")} />
                  <SortHeader label={t.columns.currency} sortKey="currency" current={list.sort} dir={list.dir} href={sortHref(base, list, "currency")} />
                  <SortHeader label={t.columns.lines} sortKey="lines" current={list.sort} dir={list.dir} href={sortHref(base, list, "lines")} align="right" />
                  <SortHeader label={t.columns.net} sortKey="net" current={list.sort} dir={list.dir} href={sortHref(base, list, "net")} align="right" />
                  <SortHeader label={t.columns.vat} sortKey="vat" current={list.sort} dir={list.dir} href={sortHref(base, list, "vat")} align="right" />
                  <SortHeader label={t.columns.gross} sortKey="gross" current={list.sort} dir={list.dir} href={sortHref(base, list, "gross")} align="right" last />
                </tr>
              </thead>
              <tbody>
                {transactions.map((transaction) => (
                  <tr key={transaction.id} data-testid="transaction-row" data-status={transaction.status} className={`border-b border-zinc-200 dark:border-zinc-800 ${transaction.status === "cancelled" ? "text-zinc-500" : ""}`}>
                    <td className="py-1 pr-4 text-right" data-testid="record-number">
                      {/* The order number opens the order (it is the order's name); the date is plain. */}
                      <Link href={`${base}/${transaction.id}`} className="underline" data-testid="transaction-link">
                        {transaction.number}
                      </Link>
                    </td>
                    <td className="py-1 pr-4" data-testid="transaction-date">
                      {transaction.transaction_date}
                    </td>
                    <td className="py-1 pr-4" data-testid="transaction-customer">
                      <Link href={`/o/${orgId}/customers/${transaction.billing_customer_id}`} className="underline">
                        {transaction.billing_customer.name}
                      </Link>
                      {!transaction.billing_customer.active && <span className="ml-1 text-xs text-zinc-500">{COMMON[language].inactiveSuffix}</span>}
                    </td>
                    <td className="py-1 pr-4">
                      <TransactionStatusBadge status={transaction.status} paid={transaction.paid_at !== null} invoice={invoiceOf.get(transaction.id)} />
                    </td>
                    <td className="py-1 pr-4" data-testid="transaction-currency">
                      {transaction.currency ?? <span className="text-zinc-500">{t.noCurrency}</span>}
                    </td>
                    <td className="py-1 pr-4 text-right">{transaction.line_count}</td>
                    <td className="py-1 pr-4 text-right" data-testid="transaction-net">
                      <DecimalText value={transaction.totals.net_amount} />
                    </td>
                    <td className="py-1 pr-4 text-right" data-testid="transaction-vat">
                      <DecimalText value={transaction.totals.vat_amount} />
                    </td>
                    <td className="py-1 text-right" data-testid="transaction-gross">
                      <DecimalText value={transaction.totals.gross_amount} />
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
