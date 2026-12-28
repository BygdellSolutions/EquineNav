import Link from "next/link";

import { BUTTON_VARIANTS, PRIMARY_LINK } from "@/components/ui/Button";
import { AttentionStrip } from "@/features/dashboard/AttentionStrip";
import { SummaryCard } from "@/features/dashboard/SummaryCard";
import { TodayList } from "@/features/dashboard/TodayList";
import type { Appointment, DraftOverview, InventorySummary, InvoicingSummary, Organization, SalesSummary } from "@/lib/api/types";
import { windowOf } from "@/lib/calendar";
import { getCredential } from "@/lib/auth/credential";
import { getMemberships } from "@/lib/orgs";
import { canUseJournal, canWriteRecords } from "@/lib/roles";
import { serverRead } from "@/lib/server-api";
import { orgLanguage } from "@/lib/i18n/server";
import { DASHBOARD } from "@/lib/i18n/dashboard";
import { SHELL } from "@/lib/i18n/shell";

/**
 * The organization at a glance: what needs doing (draft orders and invoices, invoices past their due date, returns, stock
 * problems) and how the month is going. Each figure comes from the module that owns it and counts this organization
 * only; amounts are per currency. Every card links to the list where the work is done.
 */
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

export default async function Dashboard({
  params,
  searchParams,
}: {
  params: Promise<{ orgId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { orgId } = await params;
  const language = await orgLanguage(orgId);
  const t = DASHBOARD[language];
  const requested = (await searchParams).month;
  // Only a well-formed month up to the organization's current one is passed on (the backend refuses a future month);
  // anything else shows the current month.
  const { today, timezone } = await serverRead<Organization>(orgId, "/api/organization");
  const month = typeof requested === "string" && MONTH.test(requested) && requested <= today.slice(0, 7) ? requested : null;
  const monthQuery = month ? `?${new URLSearchParams({ month })}` : "";
  // The layout has already validated the user and the organization; this read is memoized.
  const credential = await getCredential();
  const result = credential ? await getMemberships(credential) : null;
  const organization = result?.status === "ok" ? result.memberships.find((m) => m.id === orgId) : undefined;
  const role = organization?.role;
  const todayWindow = windowOf("day", today, timezone);
  const [sales, invoicing, inventory, journal, bookings] = await Promise.all([
    serverRead<SalesSummary>(orgId, "/api/transactions/summary", monthQuery),
    serverRead<InvoicingSummary>(orgId, "/api/invoices/summary", monthQuery),
    serverRead<InventorySummary>(orgId, "/api/inventory/summary"),
    // Accountants and viewers have no journal: nothing is even asked of the backend for them.
    canUseJournal(role) ? serverRead<DraftOverview>(orgId, "/api/journal/summary") : Promise.resolve(null),
    serverRead<Appointment[]>(orgId, "/api/appointments", `?${new URLSearchParams(todayWindow)}`),
  ]);
  const base = `/o/${orgId}`;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <div>
          <h1 className="text-[28px] leading-tight font-semibold tracking-tight">{t.title}</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {t.workingIn} <strong data-testid="dashboard-org">{organization?.name}</strong> {t.as} <strong>{role && SHELL[language].roles[role]}</strong> · {sales.today}
          </p>
        </div>
        <div className="flex flex-wrap gap-3 text-sm" data-testid="quick-actions">
          {canWriteRecords(role) && (
            <>
              <Link href={`${base}/transactions/new`} className={PRIMARY_LINK}>
                {t.newOrder}
              </Link>
              <Link href={`${base}/customers/new`} className={BUTTON_VARIANTS.secondary}>
                {t.newCustomer}
              </Link>
            </>
          )}
        </div>
      </div>

      <AttentionStrip
        items={[
          { label: t.attention.pastDue, count: invoicing.past_due.count, href: `${base}/invoices?payment=overdue` },
          { label: t.attention.readyToInvoice, count: invoicing.ready_to_invoice.count, href: `${base}/invoices/new` },
          { label: t.attention.refundsDue, count: invoicing.refund_due.count, href: `${base}/invoices?payment=refund_due` },
          { label: t.attention.returns, count: invoicing.returns_follow_up_due, href: `${base}/invoices?returns=follow_up_due` },
          { label: t.attention.horses, count: journal?.follow_ups_due ?? 0, href: `${base}/follow-ups` },
          { label: t.attention.outOfStock, count: inventory.out_of_stock, href: `${base}/inventory?state=out_of_stock` },
          { label: t.attention.lowStock, count: inventory.low_stock, href: `${base}/inventory?state=low_stock` },
        ]}
      />

      <TodayList orgId={orgId} appointments={bookings} zone={timezone} />

      <section aria-label={t.toDo} className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">{t.toDo}</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <SummaryCard title={t.draftOrders} count={sales.drafts} href={`${base}/transactions?status=draft`} testId="card-drafts" />
          {/* Orders are invoiced from the order itself, by delivery; this fills when a role that may not invoice completed or
              delivered one, the invoice step was refused, or an order nobody has invoiced yet gets a later delivery. */}
          {invoicing.ready_to_invoice.count > 0 && (
            <SummaryCard
              title={t.readyToInvoice}
              count={invoicing.ready_to_invoice.count}
              amounts={invoicing.ready_to_invoice.amounts}
              href={`${base}/invoices/new`}
              note={t.readyNote}
              testId="card-ready"
              tone="attention"
            />
          )}
          {journal !== null && (
            <SummaryCard
              title={t.draftJournals}
              count={journal.drafts}
              href={`${base}/journal`}
              note={role === "employee" ? t.ownEntries : t.allEntries}
              testId="card-draft-journals"
              tone="attention"
            />
          )}
          {journal !== null && (
            <SummaryCard
              title={t.followUps}
              count={journal.follow_ups_due}
              href={`${base}/follow-ups`}
              note={t.followUpsNote}
              testId="card-follow-ups"
              tone="attention"
            />
          )}
          <SummaryCard title={t.draftInvoices} count={invoicing.draft_invoices} href={`${base}/invoices?state=draft`} testId="card-draft-invoices" />
          <SummaryCard
            title={t.pastDue}
            count={invoicing.past_due.count}
            amounts={invoicing.past_due.amounts}
            href={`${base}/invoices?payment=overdue`}
            note={t.pastDueNote}
            testId="card-past-due"
            tone="attention"
          />
          <SummaryCard
            title={t.returns}
            count={invoicing.returns_open}
            // The count is every open return, so the link lists every open return (the follow-up-due filter showed fewer).
            href={`${base}/invoices?returns=open`}
            note={
              invoicing.returns_follow_up_due > 0
                ? t.returnsDueNote(invoicing.returns_follow_up_due)
                : t.returnsNote
            }
            testId="card-returns"
            tone={invoicing.returns_follow_up_due > 0 ? "attention" : undefined}
          />
          {invoicing.refund_due.count > 0 && (
            <SummaryCard
              title={t.refunds}
              count={invoicing.refund_due.count}
              amounts={invoicing.refund_due.amounts}
              href={`${base}/invoices?payment=refund_due`}
              note={t.refundsNote}
              testId="card-refund-due"
              tone="attention"
            />
          )}
        </div>
      </section>

      {inventory.tracked_items > 0 && (
        <section aria-label={t.stock} className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">{t.stock}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <SummaryCard title={t.outOfStock} count={inventory.out_of_stock} href={`${base}/inventory?state=out_of_stock`} testId="card-out-of-stock" tone="attention" />
            <SummaryCard title={t.lowStock} count={inventory.low_stock} href={`${base}/inventory?state=low_stock`} testId="card-low-stock" tone="attention" />
            <SummaryCard
              title={t.waitingSales}
              count={inventory.open_backorders}
              note={inventory.backordered_items > 0 ? t.products(inventory.backordered_items) : undefined}
              href={`${base}/inventory?state=backordered`}
              testId="card-backorders"
              tone="attention"
            />
            <SummaryCard title={t.deliveries} count={inventory.incoming_deliveries} href={`${base}/inventory?state=incoming`} testId="card-incoming" />
          </div>
        </section>
      )}

      <section aria-label={t.pending} className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">{t.pending}</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <SummaryCard
            title={t.unpaid}
            count={invoicing.unpaid.count}
            amounts={invoicing.unpaid.amounts}
            href={`${base}/invoices?payment=open`}
            note={t.unpaidNote}
            testId="card-unpaid"
          />
          <SummaryCard
            title={t.notYetDue}
            count={invoicing.not_yet_due.count}
            amounts={invoicing.not_yet_due.amounts}
            href={`${base}/invoices?payment=not_yet_due`}
            note={t.notYetDueNote}
            testId="card-not-yet-due"
          />
          <SummaryCard
            title={t.partiallyPaid}
            count={invoicing.partially_paid.count}
            amounts={invoicing.partially_paid.amounts}
            href={`${base}/invoices?state=partially_paid`}
            note={t.partiallyPaidNote}
            testId="card-partially-paid"
          />
        </div>
      </section>

      <section aria-label={t.month} className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold" data-testid="month-heading">
            {sales.next_month === null ? t.thisMonth : t.month} · {sales.month} ({sales.month_start} – {sales.month_end})
          </h2>
          <form action={base} className="flex items-center gap-2 text-sm" data-testid="month-picker">
            <Link href={`${base}?month=${sales.previous_month}`} className="rounded border border-zinc-400 px-2 py-1" aria-label={t.previousMonth} data-testid="previous-month">
              ←
            </Link>
            <input type="month" name="month" defaultValue={sales.month} max={sales.today.slice(0, 7)} aria-label={t.month} className="rounded border border-zinc-400 px-2 py-1 dark:bg-zinc-900" />
            <button type="submit" className={BUTTON_VARIANTS.secondary}>
              {t.show}
            </button>
            {sales.next_month !== null && (
              <>
                <Link href={`${base}?month=${sales.next_month}`} className="rounded border border-zinc-400 px-2 py-1" aria-label={t.nextMonth} data-testid="next-month">
                  →
                </Link>
                <Link href={base} className="underline">
                  {t.thisMonth}
                </Link>
              </>
            )}
          </form>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <SummaryCard
            title={t.completedSales}
            count={sales.completed_this_month.count}
            amounts={sales.completed_this_month.amounts}
            href={`${base}/transactions?status=completed&date_from=${sales.month_start}&date_to=${sales.month_end}`}
            note={t.incVat}
            testId="card-completed"
          />
          <SummaryCard title={t.services} count={sales.services_this_month} testId="card-services" />
          <SummaryCard
            title={t.invoiced}
            count={invoicing.issued_this_month.count}
            amounts={invoicing.issued_this_month.amounts}
            href={`${base}/invoices?state=issued&date_from=${sales.month_start}&date_to=${sales.month_end}`}
            note={t.invoicedNote}
            testId="card-invoiced"
          />
          <SummaryCard
            title={t.paid}
            count={invoicing.paid_this_month.count}
            amounts={invoicing.paid_this_month.amounts}
            href={`${base}/invoices?paid_from=${sales.month_start}&paid_to=${sales.month_end}`}
            note={t.paidMonthNote}
            testId="card-paid"
          />
          <SummaryCard
            title={t.counterSales}
            count={invoicing.counter_sales_this_month.count}
            amounts={invoicing.counter_sales_this_month.amounts}
            note={t.counterSalesNote}
            testId="card-counter-sales"
          />
        </div>
      </section>

      <section aria-label={t.year} className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold" data-testid="year-heading">
          {sales.year_end === sales.today ? t.thisYear : t.year} · {sales.year} ({sales.year_start} – {sales.year_end})
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <SummaryCard
            title={t.completedSales}
            count={sales.completed_this_year.count}
            amounts={sales.completed_this_year.amounts}
            href={`${base}/transactions?status=completed&date_from=${sales.year_start}&date_to=${sales.year_end}`}
            note={t.incVat}
            testId="card-year-completed"
          />
          <SummaryCard title={t.services} count={sales.services_this_year} testId="card-year-services" />
          <SummaryCard
            title={t.invoiced}
            count={invoicing.issued_this_year.count}
            amounts={invoicing.issued_this_year.amounts}
            href={`${base}/invoices?state=issued&date_from=${sales.year_start}&date_to=${sales.year_end}`}
            note={t.invoicedNote}
            testId="card-year-invoiced"
          />
          <SummaryCard
            title={t.paid}
            count={invoicing.paid_this_year.count}
            amounts={invoicing.paid_this_year.amounts}
            href={`${base}/invoices?paid_from=${sales.year_start}&paid_to=${sales.year_end}`}
            note={t.paidYearNote}
            testId="card-year-paid"
          />
          <SummaryCard
            title={t.counterSales}
            count={invoicing.counter_sales_this_year.count}
            amounts={invoicing.counter_sales_this_year.amounts}
            note={t.counterSalesNote}
            testId="card-year-counter-sales"
          />
        </div>
      </section>


    </div>
  );
}
