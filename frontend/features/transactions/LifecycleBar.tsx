"use client";

import Link from "next/link";
import { useState } from "react";

import { useOrgId } from "@/components/shell/org-context";
import { Button, ButtonIcon, ICONS, SECONDARY_LINK } from "@/components/ui/Button";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { Modal } from "@/components/ui/Modal";
import { Notice } from "@/components/ui/Notice";
import { useEditor } from "@/features/transactions/editor-context";
import { classify } from "@/features/transactions/failures";
import { DownloadPdf } from "@/features/invoices/DownloadPdf";
import { EmailInvoicePanel } from "@/features/invoices/EmailInvoicePanel";
import { apiFetch } from "@/lib/api/client";
import type { DeliveryLine } from "@/lib/api/errors";
import type { Invoice, InvoiceEmailDraft, InvoiceEmailLog, InvoiceStateOfOrder, PaymentMethod, Transaction } from "@/lib/api/types";
import { trimQuantity } from "@/lib/decimal";
import { useLanguage } from "@/lib/i18n/language";
import { ORDERS } from "@/lib/i18n/orders";
import { COMMON } from "@/lib/i18n/common";

type Action = "invoice" | "pay" | "reopen" | "cancel" | "wait";

const PAYMENT_METHODS: PaymentMethod[] = ["swish", "card", "cash"];

/**
 * What a draft order becomes (decided by the owner 2026-10-10): either PAID NOW at the counter (completed and paid in
 * one step, with a receipt, never invoiced) or INVOICED (completed and put on the customer's open draft invoice, or a
 * new one). There is no plain "complete": every finished order is paid or on its way to an invoice. A role that may
 * not make invoices completes the order and leaves the invoicing to an owner, admin or accountant.
 *
 * Which buttons appear is presentation; whether a step is allowed is FastAPI's decision, and a refused step is
 * explained and followed by a refresh. Each step carries the transaction's `version`, so a step decided on a stale
 * screen is refused instead of applied. The buttons wait while any editor is open.
 */
export interface ReceiptEmail {
  draft: InvoiceEmailDraft;
  emails: InvoiceEmailLog[];
  canSend: boolean;
  timeZone: string | null;
}

export function LifecycleBar({
  canInvoice = true,
  invoiceState = "none",
  receiptEmail = null,
}: {
  canInvoice?: boolean;
  invoiceState?: InvoiceStateOfOrder["state"];
  /** What the "Send receipt by email" window needs for an order paid at the counter (read on the server). */
  receiptEmail?: ReceiptEmail | null;
}) {
  const language = useLanguage();
  const t = ORDERS[language].actions;
  const methods = COMMON[language].paymentMethods;
  const PROGRESS: Record<Action, string> = { invoice: t.invoicing, pay: t.paying, reopen: t.reopening, cancel: t.cancelling, wait: t.saving };
  const orgId = useOrgId();
  const { transaction, stock, busy, editorsOpen, mutate, report, announce } = useEditor();
  const [running, setRunning] = useState<Action | null>(null);
  const [choosingMethod, setChoosingMethod] = useState(false);
  const [emailingReceipt, setEmailingReceipt] = useState(false);
  const [invoiced, setInvoiced] = useState<{ id: string } | "later" | "waiting" | null>(null);
  // Invoicing by delivery (owner, 2026-10-11): not everything is delivered and nobody has chosen yet.
  const [choice, setChoice] = useState<DeliveryLine[] | null>(null);
  const blocked = busy || editorsOpen > 0;
  const walkIn = transaction.billing_customer.walk_in === true;
  // Paying at the counter for more than is in stock is allowed (the rest is backordered), but never by accident:
  // the person at the till sees it before choosing how it was paid (decided by the owner 2026-10-11).
  const short = stock.filter((demand) => demand.shortage !== "0.000");

  async function step(action: "reopen" | "cancel") {
    setRunning(action);
    const result = await mutate(() => apiFetch<Transaction>(orgId, `/transactions/${transaction.id}/${action}`, { method: "POST", ifMatch: transaction.version }));
    setRunning(null);
    if (result !== null && !result.ok) explain(result.error);
  }

  async function payNow(method: PaymentMethod) {
    setRunning("pay");
    const result = await mutate(() =>
      apiFetch<Transaction>(orgId, `/transactions/${transaction.id}/pay-now`, { method: "POST", ifMatch: transaction.version, body: { method } }),
    );
    setRunning(null);
    setChoosingMethod(false);
    if (result !== null && !result.ok) explain(result.error);
  }

  async function invoice() {
    setRunning("invoice");
    // Completing comes first (stock, required fields); the invoice is a second request to Invoicing. If that one is
    // refused, the order is completed and waits under "Ready to invoice", and the reason is shown.
    const completed = await mutate(() => apiFetch<Transaction>(orgId, `/transactions/${transaction.id}/complete`, { method: "POST", ifMatch: transaction.version }));
    if (completed === null || !completed.ok) {
      setRunning(null);
      if (completed !== null && !completed.ok) explain(completed.error);
      return;
    }
    if (!canInvoice) {
      setRunning(null);
      setInvoiced("later");
      return;
    }
    await putOnInvoice(false);
  }

  /** The order (completed) onto the customer's draft invoice; `partial`: the person chose to invoice what is delivered. */
  async function putOnInvoice(partial: boolean) {
    setRunning("invoice");
    const draft = await mutate(() =>
      apiFetch<Invoice>(orgId, "/invoices/for-order", { method: "POST", body: partial ? { transaction_id: transaction.id, partial: true } : { transaction_id: transaction.id } }),
    );
    setRunning(null);
    if (draft === null) return;
    if (draft.ok) {
      setChoice(null);
      setInvoiced({ id: draft.data.id });
    } else if (draft.error.kind === "conflict" && draft.error.code === "partial_delivery" && draft.error.deliveryLines) {
      setChoice(draft.error.deliveryLines);
    } else explain(draft.error);
  }

  /** "Wait until everything is delivered": nothing is invoiced now; the whole order goes onto a draft when it is. */
  async function waitForDelivery() {
    setRunning("wait");
    const held = await mutate(() => apiFetch<null>(orgId, "/invoices/holds", { method: "POST", body: { transaction_id: transaction.id } }));
    setRunning(null);
    if (held === null) return;
    if (held.ok) {
      setChoice(null);
      setInvoiced("waiting");
    } else explain(held.error);
  }

  function explain(error: Parameters<typeof classify>[0]) {
    const failure = classify(error);
    if (failure.kind === "problems") announce(null); // the problems replace any earlier message below
    report(failure, "lifecycle");
  }

  const { status } = transaction;
  const paid = transaction.paid_at !== null;
  return (
    <section aria-label={t.section} data-testid="lifecycle" className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3">
        {status === "draft" && (
          <Button type="button" variant="tonal" disabled={blocked} onClick={() => setChoosingMethod(true)} data-testid="pay-now">
            <ButtonIcon path={ICONS.payment} />
            {running === "pay" ? PROGRESS.pay : t.paidNow}
          </Button>
        )}
        {status === "draft" && !walkIn && (
          <Button type="button" variant="tonal" disabled={blocked} onClick={() => void invoice()} data-testid="invoice-order">
            <ButtonIcon path={ICONS.invoice} />
            {running === "invoice" ? PROGRESS.invoice : canInvoice ? t.invoice : t.completeForInvoicing}
          </Button>
        )}
        {status === "completed" && !paid && canInvoice && !walkIn && choice === null && invoiced === null && (invoiceState === "none" || invoiceState === "waiting" || invoiceState === "partly") && (
          <Button type="button" variant="primary" disabled={blocked} onClick={() => void putOnInvoice(invoiceState === "waiting")} data-testid="invoice-completed-order">
            {running === "invoice" ? PROGRESS.invoice : invoiceState === "waiting" ? t.invoiceDelivered : t.invoice}
          </Button>
        )}
        {status === "completed" && !paid && (
          <Button type="button" variant="tonal" disabled={blocked} onClick={() => void step("reopen")} data-testid="reopen">
            <ButtonIcon path={ICONS.reopen} />
            {running === "reopen" ? PROGRESS.reopen : t.reopen}
          </Button>
        )}
        {(status === "draft" || (status === "completed" && !paid)) && (
          <ConfirmButton
            label={running === "cancel" ? PROGRESS.cancel : t.cancelOrder}
            question={t.cancelQuestion}
            confirmLabel={t.cancelConfirm}
            disabled={blocked}
            onConfirm={() => void step("cancel")}
            testId="cancel"
          />
        )}
        {paid && (
          <span className="flex flex-wrap items-center gap-3 text-sm" data-testid="paid-at-counter">
            {t.paidBy(methods[transaction.payment_method ?? ""] ?? transaction.payment_method ?? "", transaction.receipt_number_text ?? "")}
            <DownloadPdf invoice={{ id: transaction.id, status: "issued" }} path={`/invoices/receipts/${transaction.id}/pdf`} label={t.downloadReceipt} tonal />
            {receiptEmail !== null && (
              <Button type="button" variant="tonal" onClick={() => setEmailingReceipt(true)} data-testid="open-receipt-email">
                <ButtonIcon path={ICONS.mail} />
                {receiptEmail.canSend ? t.sendReceipt : t.emailsSent}
              </Button>
            )}
          </span>
        )}
        {status === "cancelled" && <span className="text-sm text-zinc-500">{t.noFurther}</span>}
      </div>
      {/* "Paid now" asks how it was paid in a pop-up window (like Record payment on an invoice); the content is only there while it is open. */}
      {status === "draft" && (
        <Modal open={choosingMethod} onClose={() => setChoosingMethod(false)} title={t.howPaidTitle} testId="pay-now-dialog">
          {choosingMethod && (
            <div className="flex flex-col gap-3">
              <span className="flex flex-wrap items-center gap-2" role="group" aria-label={t.howPaid} data-testid="payment-methods">
                <span className="text-sm">{t.paidByLabel}</span>
                {PAYMENT_METHODS.map((method) => (
                  <Button key={method} type="button" variant="tonal" disabled={blocked || running !== null} onClick={() => void payNow(method)} data-testid={`pay-${method}`}>
                    {methods[method]}
                  </Button>
                ))}
              </span>
              {short.length > 0 && (
                <Notice tone="warning" testId="pay-now-shortage">
                  <p className="font-medium">{t.notAllInStock}</p>
                  {short.map((demand) => {
                    const line = transaction.lines.find((entry) => entry.item_id === demand.item_id);
                    return (
                      <p key={demand.item_id}>
                        {t.shortLine(line?.description, trimQuantity(demand.available), trimQuantity(demand.requested), trimQuantity(demand.shortage))}
                      </p>
                    );
                  })}
                </Notice>
              )}
            </div>
          )}
        </Modal>
      )}
      {paid && receiptEmail !== null && (
        <Modal open={emailingReceipt} onClose={() => setEmailingReceipt(false)} title={t.sendReceipt} testId="receipt-email-dialog">
          <EmailInvoicePanel
            key={`receipt-${transaction.id}`}
            kind="receipt"
            invoiceId={transaction.id}
            draft={receiptEmail.draft}
            canSend={receiptEmail.canSend}
            emails={receiptEmail.emails}
            timeZone={receiptEmail.timeZone}
            bare
          />
        </Modal>
      )}
      {status === "draft" && walkIn && (
        <p className="text-sm text-zinc-500" data-testid="walk-in-hint">
          {t.walkInOnly}
        </p>
      )}
      {choice !== null && status === "completed" && (
        <Notice tone="warning" testId="partial-delivery-choice">
          <p className="font-medium">{t.notAllDelivered}</p>
          <ul className="my-1 list-disc pl-5">
            {choice.map((line, index) => (
              <li key={index}>
                {t.deliveredLine(line.description, trimQuantity(line.delivered), trimQuantity(line.ordered), trimQuantity(line.backordered))}
              </li>
            ))}
          </ul>
          <p>{t.choose}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button type="button" variant="primary" disabled={blocked || running !== null} onClick={() => void putOnInvoice(true)} data-testid="invoice-delivered-now">
              {running === "invoice" ? PROGRESS.invoice : t.invoiceDelivered}
            </Button>
            <Button type="button" disabled={blocked || running !== null} onClick={() => void waitForDelivery()} data-testid="wait-for-delivery">
              {running === "wait" ? PROGRESS.wait : t.wait}
            </Button>
          </div>
        </Notice>
      )}
      {invoiceState === "waiting" && invoiced === null && choice === null && status === "completed" && (
        <p className="text-sm text-secondary" data-testid="waiting-notice">
          {t.waiting}
        </p>
      )}
      {invoiced !== null && status === "completed" && (
        <p className="text-sm" data-testid="invoiced-notice">
          {invoiced === "later" ? (
            t.completedLater
          ) : invoiced === "waiting" ? (
            t.waiting
          ) : (
            <>
              {t.added}{" "}
              <Link href={`/o/${orgId}/invoices/${invoiced.id}`} className={SECONDARY_LINK} data-testid="open-draft-invoice">
                {t.openDraft}
              </Link>
            </>
          )}
        </p>
      )}
      {editorsOpen > 0 && status !== "cancelled" && (
        <p data-testid="lifecycle-hint" className="text-sm text-zinc-500">
          {t.saveFirst}
        </p>
      )}
    </section>
  );
}
