"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";

import { useOrgId } from "@/components/shell/org-context";
import { Button, SECONDARY_LINK } from "@/components/ui/Button";
import { EntityPicker, type PickerEntity } from "@/components/ui/EntityPicker";
import { ErrorSummary } from "@/components/ui/ErrorSummary";
import { customerSearch } from "@/features/customers/customer-picker";
import { apiFetch } from "@/lib/api/client";
import type { Customer, Transaction, TransactionCreate } from "@/lib/api/types";
import { isDateShape } from "@/lib/dates";
import { problemsFrom, useMutation } from "@/lib/forms";
import { useLanguage } from "@/lib/i18n/language";
import { ORDERS } from "@/lib/i18n/orders";

const CONTROLS = ["billing_customer_id", "transaction_date"] as const;

/**
 * A new transaction starts as a draft with only a billing customer and a date; lines are added
 * on the transaction's own page. Only active customers can be billed (the picker offers only
 * those, and FastAPI refuses others). The date is a plain YYYY-MM-DD string, prefilled with the
 * organization's own date (`today`, from FastAPI in the organization's time zone), not the browser's. No customer chosen means the field is left out and FastAPI says it is
 * required, on the picker.
 */
export function TransactionCreateForm({ today }: { today: string }) {
  const language = useLanguage();
  const t = ORDERS[language];
  const orgId = useOrgId();
  const router = useRouter();
  const { pending, error, run } = useMutation();
  const [customer, setCustomer] = useState<PickerEntity | null>(null);
  const [typedDate, setTypedDate] = useState<string | null>(null);
  const date = typedDate ?? today;

  const search = useMemo(() => customerSearch(orgId, { activeOnly: true, language }), [orgId, language]);
  const problems = problemsFrom(error, CONTROLS);
  const dateError = problems.byField.transaction_date ?? (date !== "" && !isDateShape(date) ? [t.enterDate] : undefined);

  async function walkIn() {
    // The organization's one Walk-in customer, created by FastAPI the first time it is asked for.
    const found = await run(() => apiFetch<Customer>(orgId, "/customers/walk-in", { method: "POST" }));
    if (found !== null) setCustomer({ id: found.id, label: found.name });
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const body: TransactionCreate = {
      ...(customer ? { billing_customer_id: customer.id } : {}),
      ...(date !== "" ? { transaction_date: date } : {}),
    };
    const created = await run(() => apiFetch<Transaction>(orgId, "/transactions", { method: "POST", body }));
    if (created === null) return;
    router.push(`/o/${orgId}/transactions/${created.id}?created=1`);
    router.refresh(); // drop cached pages (a list visited before) so Back does not show them without the new transaction
  }

  return (
    <form onSubmit={onSubmit} noValidate aria-label={t.new} className="panel flex max-w-xl flex-col gap-4">
      <EntityPicker label={t.billingCustomer} name="billing_customer_id" value={customer} onChange={setCustomer} search={search} error={problems.byField.billing_customer_id} />
      <div className="-mt-2 text-sm">
        <button type="button" className="underline" disabled={pending} onClick={() => void walkIn()} data-testid="walk-in-customer">
          {t.walkIn}
        </button>{" "}
        <span className="text-zinc-500">{t.walkInHint}</span>
      </div>
      <label className="flex flex-col gap-1 text-sm font-medium">
        {t.date}
        <input
          type="date"
          name="transaction_date"
          value={date}
          onChange={(event) => setTypedDate(event.target.value)}
          aria-invalid={!!dateError}
          className="rounded border border-zinc-400 px-2 py-1 font-normal dark:bg-zinc-900 aria-[invalid=true]:border-(--danger)"
        />
        {dateError && (
          <span data-testid="error-transaction_date" className="text-sm font-normal tone-danger tone-text">
            {dateError.join(" ")}
          </span>
        )}
      </label>
      <ErrorSummary messages={problems.general} />
      <div className="flex items-center gap-4">
        <Button type="submit" disabled={pending || (date !== "" && !isDateShape(date))} data-testid="submit">
          {pending ? t.creating : t.create}
        </Button>
        <Link href={`/o/${orgId}/transactions`} className={SECONDARY_LINK}>
          {t.cancel}
        </Link>
      </div>
    </form>
  );
}
