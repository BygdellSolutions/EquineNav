"use client";

import { DecimalText } from "@/components/ui/DecimalText";
import { DiscountSteps } from "@/components/ui/DiscountSteps";
import { ServiceSummary } from "@/components/ui/ServiceSummary";
import { FieldSnapshots } from "@/components/snapshots/FieldSnapshots";
import { InvoiceStatusBadge } from "@/features/invoices/InvoiceStatusBadge";
import { isOverdue } from "@/features/invoices/payment-labels";
import type { Invoice, PartySnapshot } from "@/lib/api/types";
import { formatDay } from "@/lib/timestamps";
import { useLanguage } from "@/lib/i18n/language";
import { INVOICES } from "@/lib/i18n/invoices";

/**
 * The invoice as a DOCUMENT: every word and every amount on it is the invoice's own stored
 * content. Nothing here fetches or looks anything up, and nothing is calculated: amounts, totals
 * and the VAT breakdown are the strings the server stored.
 *
 * It mentions no live record at all. Which orders the invoice is for, with links to them, is said ONCE, on the page above the
 * document ("This invoice is for"); the document itself only shows what the invoice recorded of each order, its custom fields.
 */
export function InvoiceDocument({ invoice, timeZone = null, today = null }: { invoice: Invoice; timeZone?: string | null; today?: string | null }) {
  const t = INVOICES[useLanguage()].document;
  // The number is said once, in the heading (it used to be said again in a box beside it).
  const heading = invoice.number_text !== null ? <>{t.invoice} <span data-testid="invoice-number">{invoice.number_text}</span></> : t.draftHeading;
  return (
    <article aria-label={t.invoice} data-testid="invoice-document" data-status={invoice.status} className="panel flex flex-col gap-5">
      <header className="flex flex-wrap items-center gap-3">
        <h2 data-testid="invoice-heading" className="text-xl font-semibold">
          {heading}
        </h2>
        <InvoiceStatusBadge status={invoice.status} paymentStatus={invoice.payment_status} creditStatus={invoice.credit_status} openReturns={invoice.open_returns} emailed={invoice.emailed} overdue={today !== null && isOverdue(invoice, today)} />
        <span data-testid="invoice-currency" className="text-sm text-zinc-600 dark:text-zinc-400">
          {invoice.currency}
        </span>
      </header>

      <dl className="grid max-w-md grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm" aria-label={t.details}>
        <dt>{t.invoiceDate}</dt>
        <dd data-testid="invoice-date">{invoice.invoice_date}</dd>
        <dt>{t.dueDate}</dt>
        <dd data-testid="invoice-due-date">{invoice.due_date ?? "—"}</dd>
        <dt>{t.description}</dt>
        <dd data-testid="invoice-description">{invoice.description ?? "—"}</dd>
        {invoice.vat_exemption_reason !== null && (
          <>
            <dt>{t.noVat}</dt>
            <dd data-testid="invoice-vat-exemption">{invoice.vat_exemption_reason}</dd>
          </>
        )}
        {invoice.vat_amount_sek !== null && (
          <>
            <dt>{t.vatSek}</dt>
            <dd data-testid="invoice-vat-sek">
              {invoice.vat_amount_sek} {t.rate(invoice.vat_exchange_rate, invoice.currency)}
            </dd>
          </>
        )}
        {invoice.issued_at !== null && (
          <>
            <dt>{t.issued}</dt>
            <dd data-testid="invoice-issued-at">{formatDay(invoice.issued_at, timeZone)}</dd>
          </>
        )}
        <dt>{t.version}</dt>
        <dd data-testid="invoice-version">{invoice.version}</dd>
      </dl>

      <div className="grid gap-6 sm:grid-cols-2">
        <Party title={t.from} testId="issuer" party={invoice.issuer_snapshot} />
        <Party title={t.billedTo} testId="customer" party={invoice.customer_snapshot} />
      </div>

      <section aria-label={t.lines} className="flex flex-col gap-2">
        <h3 className="text-lg font-medium">{t.lines}</h3>
        {invoice.lines.length === 0 ? (
          <p data-testid="no-lines">{t.noLines}</p>
        ) : (
          <div className="overflow-x-auto">
            <table data-testid="invoice-lines" className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-zinc-300 dark:border-zinc-700">
                  <th className="py-1 pr-3">#</th>
                  <th className="py-1 pr-3">{t.description}</th>
                  <th className="py-1 pr-3 text-right">{t.quantity}</th>
                  <th className="py-1 pr-3 text-right">{t.unitPrice}</th>
                  <th className="py-1 pr-3 text-right">{t.vatPercent}</th>
                  <th className="py-1 pr-3 text-right">{t.net}</th>
                  <th className="py-1 pr-3 text-right">{t.vat}</th>
                  <th className="py-1 text-right">{t.gross}</th>
                </tr>
              </thead>
              <tbody>
                {invoice.lines.map((line) => (
                  <tr key={line.id} data-testid="invoice-line" className="border-b border-zinc-200 align-top dark:border-zinc-800">
                    <td className="py-1 pr-3">{line.position}</td>
                    <td className="py-1 pr-3">
                      <div data-testid="line-description">{line.description}</div>
                      {/* Invoicing by delivery: a part of an order line says so, from the stored snapshot (nothing computed). */}
                      {line.ordered_quantity && line.ordered_quantity !== line.quantity && (
                        <div className="text-xs text-secondary" data-testid="line-delivery">
                          {t.ordered} <DecimalText value={line.ordered_quantity} />
                          {line.backordered_quantity && line.backordered_quantity !== "0.000" && (
                            <>
                              {" "}· {t.backordered} <DecimalText value={line.backordered_quantity} />
                            </>
                          )}
                        </div>
                      )}
                      {line.service && (
                        <ServiceSummary subject={line.service.subject_label} when={line.service.performed_at_local.slice(0, 10)} by={line.service.performed_by} notes={line.service.notes} />
                      )}
                      <FieldSnapshots fields={line.fields} label={t.lineFields(line.position)} testId="line-fields" />
                    </td>
                    <td className="py-1 pr-3 text-right" data-testid="line-quantity">
                      <DecimalText value={line.quantity} />
                    </td>
                    <td className="py-1 pr-3 text-right" data-testid="line-unit-price">
                      <DecimalText value={line.unit_price_ex_vat} />
                      <DiscountSteps list={line.list_unit_price} catalog={line.catalog_discount_percent} customer={line.customer_discount_percent} line={line.line_discount_percent} loyalty={line.loyalty_discount_percent} />
                    </td>
                    <td className="py-1 pr-3 text-right" data-testid="line-vat-rate">
                      <DecimalText value={line.vat_rate} />
                    </td>
                    <td className="py-1 pr-3 text-right" data-testid="line-net">
                      <DecimalText value={line.net_amount} />
                    </td>
                    <td className="py-1 pr-3 text-right" data-testid="line-vat">
                      <DecimalText value={line.vat_amount} />
                    </td>
                    <td className="py-1 text-right" data-testid="line-gross">
                      <DecimalText value={line.gross_amount} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-label={t.totalsSection} data-testid="invoice-totals" className="flex flex-col gap-2">
        <h3 className="text-lg font-medium">{t.totals(invoice.currency)}</h3>
        <dl className="grid max-w-md grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
          <dt>{t.netExcl}</dt>
          <dd className="text-right" data-testid="total-net">
            <DecimalText value={invoice.net_amount} />
          </dd>
          <dt>{t.vat}</dt>
          <dd className="text-right" data-testid="total-vat">
            <DecimalText value={invoice.vat_amount} />
          </dd>
          <dt className="font-medium">{t.grossIncl}</dt>
          <dd className="text-right font-medium" data-testid="total-gross">
            <DecimalText value={invoice.gross_amount} />
          </dd>
        </dl>
        {invoice.vat_breakdown.length > 0 && (
          <div className="overflow-x-auto">
            <table data-testid="vat-breakdown" className="max-w-md text-left text-sm">
              <caption className="pb-1 text-left text-zinc-500">{t.breakdown}</caption>
              <thead>
                <tr className="border-b border-zinc-300 dark:border-zinc-700">
                  <th className="py-1 pr-4">{t.vatRate}</th>
                  <th className="py-1 pr-4 text-right">{t.net}</th>
                  <th className="py-1 text-right">{t.vat}</th>
                </tr>
              </thead>
              <tbody>
                {invoice.vat_breakdown.map((row) => (
                  <tr key={row.vat_rate} data-testid="vat-row">
                    <td className="py-1 pr-4">
                      <DecimalText value={row.vat_rate} />
                    </td>
                    <td className="py-1 pr-4 text-right">
                      <DecimalText value={row.net_amount} />
                    </td>
                    <td className="py-1 text-right">
                      <DecimalText value={row.vat_amount} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {invoice.transactions
        .filter((source) => source.fields.length > 0)
        .map((source) => (
          <FieldSnapshots
            key={source.transaction_id}
            fields={source.fields}
            label={source.transaction_number !== null ? t.orderFields(source.transaction_number) : t.orderFieldsByDate(source.transaction_date)}
            testId="transaction-fields"
          />
        ))}
    </article>
  );
}

function Party({ title, testId, party }: { title: string; testId: string; party: PartySnapshot }) {
  const t = INVOICES[useLanguage()].document;
  const name = party.legal_name ?? party.name;
  const cityLine = [party.postal_code, party.city].filter((part): part is string => !!part).join(" ");
  const lines = [party.address_line1, party.address_line2, cityLine, party.country_code].filter((part): part is string => !!part);
  return (
    <section aria-label={title} data-testid={`party-${testId}`} className="flex flex-col gap-0.5 text-sm">
      <h3 className="text-lg font-medium">{title}</h3>
      <div data-testid={`party-${testId}-name`} className="font-medium">
        {name}
      </div>
      {party.our_reference && <div data-testid={`party-${testId}-reference`}>{t.ourReference} {party.our_reference}</div>}
      {lines.map((line) => (
        <div key={line}>{line}</div>
      ))}
      {party.registration_number && <div>{t.registrationNo} {party.registration_number}</div>}
      {party.vat_number && <div>{t.vatNo} {party.vat_number}</div>}
      {party.email && <div>{party.email}</div>}
      {party.phone && <div>{party.phone}</div>}
    </section>
  );
}
