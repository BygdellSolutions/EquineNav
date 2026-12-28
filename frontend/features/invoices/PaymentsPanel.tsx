"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { useOrgId } from "@/components/shell/org-context";
import { Button } from "@/components/ui/Button";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { DecimalText } from "@/components/ui/DecimalText";
import { ErrorSummary } from "@/components/ui/ErrorSummary";
import { DecimalField, SelectField, TextField } from "@/components/ui/Field";
import { PAYMENT_METHODS } from "@/features/invoices/payment-labels";
import { apiFetch } from "@/lib/api/client";
import type { Invoice, InvoicePayment } from "@/lib/api/types";
import { blankToNull, problemsFrom, useMutation } from "@/lib/forms";
import { formatDay } from "@/lib/timestamps";
import { SortHeader } from "@/components/ui/SortHeader";
import type { SortValue } from "@/lib/table-sort";
import { useSortedRows } from "@/lib/use-sorted-rows";
import { useLanguage } from "@/lib/i18n/language";
import { INVOICES } from "@/lib/i18n/invoices";
import { COMMON } from "@/lib/i18n/common";

/** What each sortable column sorts by (display only). */
const SORT_COLUMNS: Record<string, (r: InvoicePayment) => SortValue> = {
  paid_on: (r) => ({ text: r.paid_on }),
  amount: (r) => ({ decimal: r.amount }),
  fee: (r) => ({ decimal: r.fee_amount }),
  method: (r) => ({ text: r.method }),
  reference: (r) => ({ text: r.reference }),
  recorded: (r) => ({ text: r.created_at }),
};

const CONTROLS = ["amount", "fee_amount", "paid_on", "method", "reference", "note"] as const;
const DATE = "rounded border border-zinc-400 px-2 py-1 font-normal dark:bg-zinc-900";

const ZERO = /^0*(?:\.0*)?$/;

/**
 * Payments of an issued invoice, recorded by hand: what is paid and outstanding (after credit notes), every payment,
 * refund and reversal with who recorded it, and, for those who keep the books, a form to record a payment, or a refund
 * when more was paid than is owed after a credit. A row recorded by mistake is reversed, never deleted. The backend
 * refuses more than is outstanding (or due back), more than the unpaid reminder fee, and a date in the future.
 */
export function PaymentsPanel({ invoice, canRecord, today, timeZone, bare = false }: { invoice: Invoice; canRecord: boolean; today: string; timeZone: string | null; bare?: boolean }) {
  const language = useLanguage();
  const t = INVOICES[language].payments;
  const methods = COMMON[language].paymentMethods;
  const all = INVOICES[language];
  const orgId = useOrgId();
  const router = useRouter();
  const { pending, error, run } = useMutation();
  const outstanding = invoice.outstanding_amount ?? "0.00";
  const refundDue = invoice.refund_due_amount ?? "0.00";
  const owesRefund = !ZERO.test(refundDue);
  const feeUnpaid = invoice.reminder_fee_unpaid ?? "0.00";
  const owesFee = !owesRefund && !ZERO.test(feeUnpaid);
  const [form, setForm] = useState({ amount: owesRefund ? refundDue : outstanding, fee_amount: feeUnpaid, paid_on: today, method: owesRefund ? "bank_transfer" : "bankgiro", reference: "", note: "" });
  const problems = problemsFrom(error, CONTROLS);
  const set = (key: keyof typeof form) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  const sorted = useSortedRows(invoice.payments, SORT_COLUMNS);
  if (invoice.status !== "issued" || invoice.payment_status === null) return null;
  const showFees = invoice.payments.some((payment) => !ZERO.test(payment.fee_amount));

  async function record(event: FormEvent) {
    event.preventDefault();
    const body = { amount: form.amount.trim(), ...(owesFee ? { fee_amount: form.fee_amount.trim() || "0" } : {}), paid_on: form.paid_on, method: form.method, reference: blankToNull(form.reference), note: blankToNull(form.note) };
    const saved = await run(() => apiFetch<Invoice>(orgId, `/invoices/${invoice.id}/${owesRefund ? "refunds" : "payments"}`, { method: "POST", body }));
    if (saved === null) return;
    setForm({ amount: saved.outstanding_amount ?? "0.00", fee_amount: saved.reminder_fee_unpaid ?? "0.00", paid_on: today, method: form.method, reference: "", note: "" });
    router.refresh();
  }

  async function reverse(paymentId: string) {
    const saved = await run(() => apiFetch<Invoice>(orgId, `/invoices/${invoice.id}/payments/${paymentId}/reverse`, { method: "POST", body: {} }));
    if (saved !== null) router.refresh();
  }

  return (
    // `bare`: shown inside a pop-up window, which has the title and the frame already.
    <section aria-label={all.dialogs.payments} data-testid="payments-panel" className={bare ? "flex flex-col gap-3" : "panel flex max-w-3xl flex-col gap-3"}>
      {!bare && <h2 className="text-lg font-semibold">{all.dialogs.payments}</h2>}
      <p className="text-sm">
        <span className="font-semibold" data-testid="payment-status">
          {all.status.payment[invoice.payment_status]}
        </span>{" "}
        · {t.paid} <DecimalText value={invoice.paid_amount ?? "0.00"} /> · {t.remaining}{" "}
        <span data-testid="payment-outstanding">
          <DecimalText value={outstanding} />
        </span>{" "}
        {invoice.currency}
        {invoice.credited_amount && !ZERO.test(invoice.credited_amount) && (
          <>
            {" "}
            · {t.credited}{" "}
            <span data-testid="payment-credited">
              <DecimalText value={invoice.credited_amount} />
            </span>
          </>
        )}
      </p>
      {owesRefund && (
        <p className="text-sm font-semibold tone-warning tone-text" data-testid="refund-due-amount">
          {t.refundDue} <DecimalText value={refundDue} /> {t.beyondOwed(invoice.currency)}
        </p>
      )}
      {invoice.payments.length > 0 && (
        <div className="overflow-x-auto">
          <table className="text-left text-sm">
            <thead>
              <tr className="border-b border-zinc-300 dark:border-zinc-700">
                <SortHeader label={t.paidOn} {...sorted.header("paid_on")} />
                <SortHeader label={t.amount} {...sorted.header("amount")} align="right" />
                {showFees && <SortHeader label={t.reminderFee} {...sorted.header("fee")} align="right" />}
                <SortHeader label={t.method} {...sorted.header("method")} />
                <SortHeader label={t.reference} {...sorted.header("reference")} />
                <SortHeader label={t.recorded} {...sorted.header("recorded")} />
                <th />
              </tr>
            </thead>
            <tbody>
              {sorted.rows.map((payment) => (
                <tr key={payment.id} data-testid="payment-row" className="border-b border-zinc-200 align-top dark:border-zinc-800">
                  <td className="py-1 pr-4">{payment.paid_on}</td>
                  <td className="py-1 pr-4 text-right">
                    <DecimalText value={payment.amount} />
                  </td>
                  {showFees && (
                    <td className="py-1 pr-4 text-right">
                      <DecimalText value={payment.fee_amount} />
                    </td>
                  )}
                  <td className="py-1 pr-4">
                    {payment.kind === "reversal" ? t.reversal : payment.kind === "refund" ? `${t.refund} · ${methods[payment.method] ?? payment.method}` : (methods[payment.method] ?? payment.method)}
                    {payment.reversed && <span className="block text-xs text-zinc-500">{t.reversed}</span>}
                  </td>
                  <td className="py-1 pr-4">
                    {payment.reference}
                    {payment.note && <span className="block text-xs italic text-zinc-500">{payment.note}</span>}
                  </td>
                  <td className="py-1 pr-4 text-xs text-zinc-500">
                    {formatDay(payment.created_at, timeZone)}
                    {payment.created_by_name && ` ${COMMON[language].byPerson(payment.created_by_name)}`}
                  </td>
                  <td className="py-1">
                    {canRecord && !payment.reversed && payment.kind !== "reversal" && (
                      <ConfirmButton
                        label={t.reverse}
                        question={t.reverseQuestion(t.kinds[payment.kind] ?? payment.kind)}
                        confirmLabel={t.reverseConfirm}
                        disabled={pending}
                        onConfirm={() => void reverse(payment.id)}
                        testId="reverse-payment"
                      />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {canRecord && (invoice.payment_status !== "paid" || owesRefund || owesFee) && (
        <form onSubmit={record} noValidate aria-label={owesRefund ? all.dialogs.recordRefund : all.dialogs.recordPayment} className="flex flex-col gap-3">
          <h3 className="font-medium">{owesRefund ? t.recordRefundTitle : t.recordPaymentTitle}</h3>
          <DecimalField label={t.amountIn(invoice.currency)} name="amount" value={form.amount} onChange={set("amount")} error={problems.byField.amount} />
          {owesFee && <DecimalField label={t.reminderFeeIn(invoice.currency)} name="fee_amount" value={form.fee_amount} onChange={set("fee_amount")} error={problems.byField.fee_amount} />}
          <label className="flex flex-col gap-1 text-sm font-medium">
            {owesRefund ? t.paidBackOn : t.paidOn}
            <input type="date" name="paid_on" value={form.paid_on} max={today} onChange={(event) => set("paid_on")(event.target.value)} className={DATE} />
            {problems.byField.paid_on && (
              <span className="text-sm font-normal tone-danger tone-text" data-testid="error-paid_on">
                {problems.byField.paid_on.join(" ")}
              </span>
            )}
          </label>
          <SelectField label={t.method} name="method" value={form.method} onChange={set("method")} options={PAYMENT_METHODS.map((value) => ({ value, label: methods[value] }))} error={problems.byField.method} />
          <TextField label={t.referenceOptional} name="reference" value={form.reference} onChange={set("reference")} error={problems.byField.reference} autoComplete="off" hint={t.referenceHint} />
          <TextField label={t.noteOptional} name="note" value={form.note} onChange={set("note")} error={problems.byField.note} autoComplete="off" />
          <ErrorSummary messages={problems.general} />
          <div>
            <Button type="submit" disabled={pending} data-testid={owesRefund ? "record-refund" : "record-payment"}>
              {pending ? t.saving : owesRefund ? all.dialogs.recordRefund : all.dialogs.recordPayment}
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
