"use client";

import type { Invoice, InvoiceStatus } from "@/lib/api/types";
import { TONE } from "@/lib/status";
import { useLanguage } from "@/lib/i18n/language";
import { INVOICES } from "@/lib/i18n/invoices";
import { RETURN_OPEN_CLASS } from "@/features/invoices/payment-labels";

const PAYMENT_TONES: Record<NonNullable<Invoice["payment_status"]>, string> = { unpaid: "tone-info", partially_paid: "tone-purple", paid: "tone-success" };

/**
 * Where an invoice stands, as the server reports it: a draft is "Draft"; an issued invoice says how far it is paid
 * (Unpaid, Partially paid, Paid), or "Credited" when credit notes cancel all of it. A partly credited invoice shows its
 * payment state and a second "Partly credited" badge. Without a payment state (an older answer) it is "Issued".
 *
 * An invoice that has been emailed to the customer also gets a small "Sent" badge, but only while it is still waiting to be settled:
 * once it is paid or fully credited the "Sent" is dropped and the invoice says just "Paid" (or "Credited"). A draft is never "Sent".
 */
export function InvoiceStatusBadge({
  status,
  paymentStatus = null,
  creditStatus = null,
  openReturns = 0,
  emailed = false,
  overdue = false,
}: {
  status: InvoiceStatus;
  paymentStatus?: Invoice["payment_status"];
  creditStatus?: Invoice["credit_status"];
  openReturns?: number;
  emailed?: boolean;
  overdue?: boolean;
}) {
  const t = INVOICES[useLanguage()].status;
  const [label, tone] =
    status === "draft" ? [t.draft, "tone-warning"] : creditStatus === "credited" ? [t.credited, "tone-neutral"] : paymentStatus ? [t.payment[paymentStatus], PAYMENT_TONES[paymentStatus]] : [t.issued, "tone-info"];
  return (
    <span className="inline-flex gap-1 whitespace-nowrap">
      <span
        data-testid="invoice-status"
        data-status={status}
        data-payment={paymentStatus ?? undefined}
        data-credit={creditStatus ?? undefined}
        className={`badge ${tone}`}
      >
        {label}
      </span>
      {overdue && (
        <span data-testid="invoice-overdue" className={`badge ${TONE.danger}`}>
          {t.overdue}
        </span>
      )}
      {status === "issued" && emailed && paymentStatus !== "paid" && creditStatus !== "credited" && (
        <span data-testid="invoice-sent" className="badge tone-teal gap-1">
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 6h18v12H3zM3 7l9 6 9-6" />
          </svg>
          {t.sent}
        </span>
      )}
      {status === "issued" && creditStatus === "partly_credited" && (
        <span data-testid="credit-status" className="badge tone-neutral">
          {t.partly_credited}
        </span>
      )}
      {status === "issued" && openReturns > 0 && (
        <span data-testid="return-open" className={RETURN_OPEN_CLASS}>
          {t.returnOpen}
        </span>
      )}
    </span>
  );
}
