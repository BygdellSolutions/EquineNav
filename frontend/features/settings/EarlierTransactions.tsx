"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { useOrgId } from "@/components/shell/org-context";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { ErrorSummary } from "@/components/ui/ErrorSummary";
import { Notice } from "@/components/ui/Notice";
import { apiFetch } from "@/lib/api/client";
import type { AssignCurrencyResult, CurrencyStatus } from "@/lib/api/types";
import { useLanguage } from "@/lib/i18n/language";
import { SETTINGS } from "@/lib/i18n/settings";
import { problemsFrom, useMutation } from "@/lib/forms";

/**
 * Transactions that were created before currencies existed have no currency, and the platform
 * never guesses one. An owner or admin can state that they were all priced in the organization's
 * currency; until then they stay as they are (and are shown as having no currency). Nothing
 * appears here when every transaction already has a currency.
 */
export function EarlierTransactions({ status, canEdit }: { status: CurrencyStatus; canEdit: boolean }) {
  const t = SETTINGS[useLanguage()].earlier;
  const orgId = useOrgId();
  const router = useRouter();
  const { pending, error, run } = useMutation();
  const [assigned, setAssigned] = useState<AssignCurrencyResult | null>(null);
  const problems = problemsFrom(error, []);

  if (status.transactions_without_currency === 0 && assigned === null) return null;
  const count = status.transactions_without_currency;

  async function assign(currency: string) {
    const result = await run(() => apiFetch<AssignCurrencyResult>(orgId, "/transactions/assign-currency", { method: "POST", body: { currency } }));
    if (result === null) return;
    setAssigned(result);
    router.refresh();
  }

  return (
    <section aria-label={t.title} data-testid="earlier-transactions" className="panel flex max-w-xl flex-col gap-2">
      <h2 className="text-lg font-medium">{t.title}</h2>
      {assigned !== null ? (
        <Notice testId="assigned">
          {t.assigned(assigned.assigned, assigned.currency)}
        </Notice>
      ) : (
        <>
          <p className="text-sm" data-testid="earlier-count">
            {t.count(count)}
          </p>
          {status.default_currency === null ? (
            <p className="text-sm text-zinc-600 dark:text-zinc-400">{t.setFirst}</p>
          ) : canEdit ? (
            <>
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                {t.explain(status.default_currency)}
              </p>
              <div>
                <ConfirmButton
                  label={t.button(status.default_currency)}
                  question={t.question(status.default_currency, count)}
                  confirmLabel={t.confirm}
                  onConfirm={() => void assign(status.default_currency as string)}
                  disabled={pending}
                  testId="assign-currency"
                />
              </div>
            </>
          ) : (
            <p className="text-sm text-zinc-600 dark:text-zinc-400">{t.ownerOrAdmin}</p>
          )}
        </>
      )}
      <ErrorSummary messages={problems.general} />
    </section>
  );
}
