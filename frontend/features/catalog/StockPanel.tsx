"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { useOrgId } from "@/components/shell/org-context";
import { Button } from "@/components/ui/Button";
import { ErrorSummary } from "@/components/ui/ErrorSummary";
import { DecimalField, SelectField, TextField } from "@/components/ui/Field";
import { apiFetch } from "@/lib/api/client";
import type { ItemAvailability, Stock, StockMovement } from "@/lib/api/types";
import { blankToNull, problemsFrom, useMutation } from "@/lib/forms";
import { formatDay } from "@/lib/timestamps";

import { StockBadges } from "./StockBadges";
import { trimQuantity } from "@/lib/decimal";
import { SortHeader } from "@/components/ui/SortHeader";
import type { SortValue } from "@/lib/table-sort";
import { useSortedRows } from "@/lib/use-sorted-rows";
import { useLanguage } from "@/lib/i18n/language";
import { CATALOG } from "@/lib/i18n/catalog";

/** What each sortable column sorts by (display only). */
const SORT_COLUMNS: Record<string, (r: StockMovement) => SortValue> = {
  when: (r) => ({ text: r.created_at }),
  what: (r) => ({ text: r.reason }),
  change: (r) => ({ decimal: r.quantity_change }),
  after: (r) => ({ decimal: r.quantity_after }),
  note: (r) => ({ text: r.note }),
  by: (r) => ({ text: r.created_by_name }),
};

const CONTROLS = ["kind", "quantity", "note"] as const;

/**
 * The physical stock of a product that tracks it: the quantity on hand and the movements that explain it, newest
 * first. A member who may write records counts, adds or removes stock; every change after the opening count needs a
 * note saying why. Stock never goes below zero (the backend refuses and says how much is on hand).
 */
export function StockPanel({
  itemId,
  stock,
  figures,
  canAdjust,
  timeZone,
  bare = false,
}: {
  itemId: string;
  stock: Stock;
  /** Sold-not-delivered, available and incoming next to on hand (null: not read). */
  figures: ItemAvailability | null;
  canAdjust: boolean;
  timeZone: string | null;
  /** Shown inside a pop-up window, which has the title and the frame already. */
  bare?: boolean;
}) {
  const t = CATALOG[useLanguage()].stock;
  const kinds = (["count", "add", "remove"] as const).map((value) => ({ value, label: t.kinds[value] }));
  const orgId = useOrgId();
  const router = useRouter();
  const { pending, error, run } = useMutation();
  const [kind, setKind] = useState("count");
  const [quantity, setQuantity] = useState("");
  const [note, setNote] = useState("");
  const problems = problemsFrom(error, CONTROLS);
  const opening = stock.movements.length === 0;

  async function adjust(event: FormEvent) {
    event.preventDefault();
    const body = { kind: opening ? "count" : kind, quantity: quantity.trim(), note: blankToNull(note) };
    const saved = await run(() => apiFetch<Stock>(orgId, `/items/${itemId}/stock`, { method: "POST", body }));
    if (saved === null) return;
    setQuantity("");
    setNote("");
    router.refresh();
  }

  const sorted = useSortedRows(stock.movements, SORT_COLUMNS);
  return (
    <section aria-label={t.title} data-testid="stock-panel" className={bare ? "flex flex-col gap-3" : "panel flex max-w-5xl flex-col gap-3"}>
      {bare ? (
        figures && <StockBadges states={figures.states} />
      ) : (
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          {t.title} {figures && <StockBadges states={figures.states} />}
        </h2>
      )}
      <p className="text-sm">
        {t.onHand}{" "}
        <span className="font-semibold" data-testid="on-hand">
          {trimQuantity(stock.on_hand)}
        </span>{" "}
       
        {figures && (
          <span className="text-zinc-600 dark:text-zinc-400" data-testid="stock-figures">
            {" "}
            {t.figures(trimQuantity(figures.allocated), trimQuantity(figures.committed), trimQuantity(figures.available), trimQuantity(figures.incoming))}
          </span>
        )}
      </p>
      {stock.movements.length > 0 && (
        <details data-testid="stock-history-toggle">
          <summary className="cursor-pointer select-none text-sm text-zinc-700 underline dark:text-zinc-300">{t.history(stock.movements.length)}</summary>
          <div className="overflow-x-auto">
            <table className="text-left text-sm">
              <thead>
                <tr className="border-b border-zinc-300 dark:border-zinc-700">
                  <SortHeader label={t.when} {...sorted.header("when")} />
                  <SortHeader label={t.what} {...sorted.header("what")} />
                  <SortHeader label={t.change} {...sorted.header("change")} align="right" />
                  <SortHeader label={t.after} {...sorted.header("after")} align="right" />
                  <SortHeader label={t.note} {...sorted.header("note")} />
                  <SortHeader label={t.by} {...sorted.header("by")} />
                </tr>
              </thead>
              <tbody>
                {sorted.rows.map((movement) => (
                  <tr key={movement.id} data-testid="stock-movement" className="border-b border-zinc-200 dark:border-zinc-800">
                    <td className="py-1 pr-4">{formatDay(movement.created_at, timeZone)}</td>
                    <td className="py-1 pr-4">{t.reasons[movement.reason]}</td>
                    <td className="py-1 pr-4 text-right">
                      {movement.quantity_change.startsWith("-") || trimQuantity(movement.quantity_change) === "0" ? "" : "+"}
                      {trimQuantity(movement.quantity_change)}
                    </td>
                    <td className="py-1 pr-4 text-right">
                      {trimQuantity(movement.quantity_after)}
                    </td>
                    <td className="py-1 pr-4">{movement.note}</td>
                    <td className="py-1 pr-4">{movement.created_by_name ?? <span className="text-zinc-500">{t.notRecorded}</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
      {canAdjust && (
        <form onSubmit={adjust} noValidate aria-label={t.form} className="flex flex-col gap-3">
          <h3 className="font-medium">{opening ? t.recordOpening : t.changeStock}</h3>
          {!opening && <SelectField label={t.change} name="kind" value={kind} onChange={setKind} options={kinds} error={problems.byField.kind} />}
          <DecimalField label={opening ? t.counted : t.quantity} name="quantity" value={quantity} onChange={setQuantity} error={problems.byField.quantity} />
          <TextField
            label={opening ? t.noteOptional : t.why}
            name="note"
            value={note}
            onChange={setNote}
            error={problems.byField.note}
            autoComplete="off"
          />
          <ErrorSummary messages={problems.general} />
          <div>
            <Button type="submit" disabled={pending} data-testid="submit-stock">
              {pending ? t.saving : opening ? t.submitOpening : t.submit}
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
