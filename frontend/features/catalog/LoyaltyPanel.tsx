"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { useOrgId } from "@/components/shell/org-context";
import { Button } from "@/components/ui/Button";
import { ErrorSummary } from "@/components/ui/ErrorSummary";
import { DecimalField, TextField } from "@/components/ui/Field";
import { YesNo } from "@/components/ui/YesNo";
import { apiFetch } from "@/lib/api/client";
import type { LoyaltyRule } from "@/lib/api/types";
import { trimQuantity } from "@/lib/decimal";
import { problemsFrom, useMutation } from "@/lib/forms";
import { CATALOG } from "@/lib/i18n/catalog";
import { useLanguage } from "@/lib/i18n/language";

const CONTROLS = ["visits", "percent"] as const;

/** A service's loyalty card as it reads in a list or on the item: "6 services, then 50 %", or No. */
export function LoyaltyBadge({ rule }: { rule: LoyaltyRule | null }) {
  const t = CATALOG[useLanguage()].loyalty;
  if (rule === null) return <YesNo yes={false} />;
  return <span className="badge tone-success">{t.rule(rule.visits, trimQuantity(rule.percent))}</span>;
}

/** "After N of this service, the next one is X % off" for one service. Horses are switched on one by one on their own pages. */
export function LoyaltyPanel({ itemId, rule, canManage }: { itemId: string; rule: LoyaltyRule | null; canManage: boolean }) {
  const t = CATALOG[useLanguage()].loyalty;
  const orgId = useOrgId();
  const router = useRouter();
  const { pending, error, run } = useMutation();
  const [on, setOn] = useState(rule !== null);
  const [visits, setVisits] = useState(rule === null ? "" : String(rule.visits));
  const [percent, setPercent] = useState(rule === null ? "" : trimQuantity(rule.percent));
  const problems = problemsFrom(error, CONTROLS);
  // Only for values the server would accept, so the sentence is never about half-typed input.
  // A count of services, not money.
  // eslint-disable-next-line no-restricted-syntax
  const count = /^[1-9]\d{0,2}$/.test(visits) ? Number(visits) : null;
  const example = count !== null && /^\d{1,3}([.,]\d{1,2})?$/.test(percent) ? t.example(count, percent) : null;

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!on && rule === null) return;
    const path = `/loyalty/rules/${itemId}`;
    const done = await run(() =>
      on ? apiFetch<LoyaltyRule>(orgId, path, { method: "POST", body: { visits, percent } }) : apiFetch<null>(orgId, path, { method: "DELETE" }),
    );
    if (done !== null) router.refresh();
  }

  if (!canManage) {
    return (
      <p data-testid="loyalty-rule">
        <LoyaltyBadge rule={rule} />
      </p>
    );
  }
  return (
    <form onSubmit={save} noValidate aria-label={t.title} data-testid="loyalty-form" className="flex flex-col gap-3">
      <p className="text-sm text-zinc-500">{t.explain}</p>
      <label className="flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" checked={on} onChange={(event) => setOn(event.target.checked)} />
        {t.enable}
      </label>
      {on && (
        <>
          <TextField label={t.visits} name="visits" value={visits} onChange={setVisits} error={problems.byField.visits} inputMode="decimal" autoComplete="off" />
          <DecimalField label={t.percent} name="percent" value={percent} onChange={setPercent} error={problems.byField.percent} />
          {example && (
            <p className="text-sm" data-testid="loyalty-example">
              {example}
            </p>
          )}
        </>
      )}
      <ErrorSummary messages={problems.general} />
      <div>
        <Button type="submit" disabled={pending} data-testid="save-loyalty">
          {pending ? t.saving : t.save}
        </Button>
      </div>
    </form>
  );
}
