"use client";

import { LineRow } from "@/features/transactions/LineRow";
import { useEditor } from "@/features/transactions/editor-context";
import { useLanguage } from "@/lib/i18n/language";
import { ORDERS } from "@/lib/i18n/orders";

/**
 * The lines, in the order the server sent them (no sorting, no reordering). The row number is
 * only a label for the position in this list; positions on the server can have gaps after a
 * delete. Rows are keyed by the line's id, so a row keeps its identity across refreshes.
 */
export function LinesTable() {
  const t = ORDERS[useLanguage()].lines;
  const { transaction, refreshing } = useEditor();

  return (
    <section aria-label={t.title} aria-busy={refreshing} data-testid="lines" data-updating={refreshing || undefined} className={`panel flex flex-col gap-2 ${refreshing ? "opacity-50" : ""}`}>
      <h2 className="text-lg font-medium">{t.title}</h2>
      {transaction.lines.length === 0 ? (
        <p data-testid="no-lines">{t.none}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-zinc-300 dark:border-zinc-700">
                <th className="py-1 pr-3">#</th>
                <th className="py-1 pr-3">{t.description}</th>
                <th className="py-1 pr-3 text-right">{t.quantity}</th>
                <th className="py-1 pr-3 text-right">{t.unitPrice}</th>
                <th className="py-1 pr-3 text-right">{t.vatPercent}</th>
                <th className="py-1 pr-3 text-right">{t.net}</th>
                <th className="py-1 pr-3 text-right">{t.vat}</th>
                <th className="py-1 pr-3 text-right">{t.gross}</th>
                <th className="py-1 pr-3">{t.item}</th>
                <th className="py-1">
                  <span className="sr-only">{t.actions}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {transaction.lines.map((line, index) => (
                <LineRow key={line.id} line={line} ordinal={index + 1} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
