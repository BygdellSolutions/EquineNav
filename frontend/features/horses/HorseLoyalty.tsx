"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { useOrgId } from "@/components/shell/org-context";
import { Button } from "@/components/ui/Button";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { ErrorSummary } from "@/components/ui/ErrorSummary";
import { TextField } from "@/components/ui/Field";
import { apiFetch } from "@/lib/api/client";
import type { LoyaltyStatus } from "@/lib/api/types";
import { trimQuantity } from "@/lib/decimal";
import { problemsFrom, useMutation } from "@/lib/forms";
import { HORSES } from "@/lib/i18n/horses";
import { useLanguage } from "@/lib/i18n/language";

type Card = LoyaltyStatus["cards"][number];

/** One service's card for this horse: how far it has come, and the number carried over from a paper card. */
function CardRow({ horseId, card, enabled, canManage }: { horseId: string; card: Card; enabled: boolean; canManage: boolean }) {
  const t = HORSES[useLanguage()].loyalty;
  const orgId = useOrgId();
  const router = useRouter();
  const { pending, error, run } = useMutation();
  const [starting, setStarting] = useState(String(card.starting));
  const problems = problemsFrom(error, ["starting"]);

  async function save(event: FormEvent) {
    event.preventDefault();
    const saved = await run(() => apiFetch<LoyaltyStatus>(orgId, `/loyalty/subjects/horse/${horseId}/items/${card.item_id}`, { method: "POST", body: { starting } }));
    if (saved !== null) router.refresh();
  }

  return (
    <li data-testid="loyalty-card" className="flex flex-col gap-2 border-b border-zinc-200 pb-3 dark:border-zinc-800">
      <p className="font-medium">{card.item_name}</p>
      <p data-testid="loyalty-progress" className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-zinc-500">{t.rule(card.visits, trimQuantity(card.percent))}</span>
        {enabled && <span>{t.progress(card.stamps, card.visits)}</span>}
        {card.reward_waiting && <span className="badge tone-success">{t.next(trimQuantity(card.percent))}</span>}
      </p>
      {card.starting_saved && (
        <p className="text-sm text-zinc-500" data-testid="loyalty-started">
          {t.started(card.starting)}
        </p>
      )}
      {enabled && canManage && !card.starting_saved && (
        <form onSubmit={save} noValidate className="flex flex-wrap items-end gap-2">
          <TextField label={t.starting} name="starting" value={starting} onChange={setStarting} error={problems.byField.starting} inputMode="decimal" autoComplete="off" />
          <Button type="submit" variant="tonal" disabled={pending} data-testid="save-starting">
            {t.saveStarting}
          </Button>
          <ErrorSummary messages={problems.general} />
          <p className="w-full text-sm text-zinc-500">{t.startingOnce}</p>
        </form>
      )}
    </li>
  );
}

/**
 * The loyalty card for one horse: switched on or off here, and counted by itself from then on. The rules belong to the services and are
 * set in the catalog. Owners and admins change; everyone reads.
 */
export function HorseLoyalty({ horseId, status, canManage }: { horseId: string; status: LoyaltyStatus; canManage: boolean }) {
  const t = HORSES[useLanguage()].loyalty;
  const orgId = useOrgId();
  const router = useRouter();
  const { pending, error, run } = useMutation();
  const problems = problemsFrom(error, []);

  async function switchTo(enabled: boolean) {
    const saved = await run(() => apiFetch<LoyaltyStatus>(orgId, `/loyalty/subjects/horse/${horseId}`, { method: "POST", body: { enabled } }));
    if (saved !== null) router.refresh();
  }

  if (status.cards.length === 0 && !status.enabled) {
    return (
      <p data-testid="horse-loyalty" className="text-sm text-zinc-500">
        {t.noCards}
      </p>
    );
  }
  return (
    <section data-testid="horse-loyalty" aria-label={t.title} className="flex flex-col gap-3">
      <p className="text-sm">{status.enabled ? t.isOn : t.isOff}</p>
      <ul className="flex flex-col gap-3">
        {status.cards.map((card) => (
          <CardRow key={card.item_id} horseId={horseId} card={card} enabled={status.enabled} canManage={canManage} />
        ))}
      </ul>
      <ErrorSummary messages={problems.general} />
      {canManage && (
        <div>
          {status.enabled ? (
            <ConfirmButton label={t.switchOff} question={t.switchOffQuestion} confirmLabel={t.switchOffConfirm} disabled={pending} onConfirm={() => void switchTo(false)} testId="loyalty-off" />
          ) : (
            <Button type="button" disabled={pending} onClick={() => void switchTo(true)} data-testid="loyalty-on">
              {t.switchOn}
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
