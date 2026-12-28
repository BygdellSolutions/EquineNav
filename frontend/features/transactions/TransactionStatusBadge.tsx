"use client";

import type { InvoiceStateOfOrder, TransactionStatus } from "@/lib/api/types";
import { useLanguage } from "@/lib/i18n/language";
import { ORDERS } from "@/lib/i18n/orders";

const LOOK: Record<TransactionStatus, string> = { draft: "tone-warning", completed: "tone-success", cancelled: "tone-neutral" };
/** A completed order (not paid at the counter) read by where its invoicing stands (owner, 2026-10-11). */
const INVOICING: Record<InvoiceStateOfOrder["state"], string> = { none: "tone-orange", waiting: "tone-primary", draft: "tone-warning", partly: "tone-purple", invoiced: "tone-primary" };

/**
 * The lifecycle status of a transaction, as the server reports it. Presentation only. With `invoice` (where Invoicing
 * says the order stands), a completed order reads by its invoicing instead: Not invoiced, Waiting for delivery,
 * Invoice draft, Partly invoiced or Invoiced.
 * The lifecycle status itself is unchanged (it is not an invoicing state).
 */
export function TransactionStatusBadge({ status, paid = false, invoice }: { status: TransactionStatus; paid?: boolean; invoice?: InvoiceStateOfOrder["state"] }) {
  const t = ORDERS[useLanguage()];
  // A completed order paid at the counter reads "Paid" (its status is still "completed").
  const [label, tone] =
    status !== "completed" ? [t.statuses[status], LOOK[status]] : paid ? [t.paid, "tone-success"] : invoice ? [t.invoiceStates[invoice], INVOICING[invoice]] : [t.statuses.completed, LOOK.completed];
  return (
    <span data-testid="tx-status" data-status={status} data-paid={paid ? "true" : undefined} data-invoice={invoice} className={`badge ${tone}`}>
      {label}
    </span>
  );
}
