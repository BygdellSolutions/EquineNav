"use client";

import Link from "next/link";
import { useState } from "react";

import { useOrgId } from "@/components/shell/org-context";
import { Button } from "@/components/ui/Button";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { DecimalText } from "@/components/ui/DecimalText";
import { DiscountSteps } from "@/components/ui/DiscountSteps";
import { ServiceSummary } from "@/components/ui/ServiceSummary";
import { useEditor } from "@/features/transactions/editor-context";
import { classify } from "@/features/transactions/failures";
import { LineEditor } from "@/features/transactions/LineEditor";
import { LineFields } from "@/features/transactions/LineFields";
import { apiFetch } from "@/lib/api/client";
import type { TransactionLine } from "@/lib/api/types";
import { formatDay } from "@/lib/timestamps";
import { trimQuantity } from "@/lib/decimal";
import { useLanguage } from "@/lib/i18n/language";
import { ORDERS } from "@/lib/i18n/orders";

/**
 * One line, shown exactly as stored: its own description, unit, quantity, price and VAT (the
 * snapshot taken when it was added or last edited) and the amounts FastAPI calculated. Nothing
 * here looks up the catalog item; `item_id` is only a link.
 */
export function LineRow({ line, ordinal }: { line: TransactionLine; ordinal: number }) {
  const all = ORDERS[useLanguage()];
  const t = all.line;
  const orgId = useOrgId();
  const { transaction, timeZone, stock, fulfillment, readOnly, busy, mutate, report } = useEditor();
  const fulfilled = transaction.status === "completed" ? fulfillment.find((entry) => entry.transaction_line_id === line.id) : undefined;
  const demand = line.item_id && transaction.status === "draft" ? stock.find((entry) => entry.item_id === line.item_id) : undefined;
  const shortage = demand && demand.shortage !== "0.000" ? demand : undefined;
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // An open editor must not come back to life if the transaction stops being a draft and is
  // reopened later: adjust the state when that prop changes.
  const [wasReadOnly, setWasReadOnly] = useState(readOnly);
  if (readOnly !== wasReadOnly) {
    setWasReadOnly(readOnly);
    if (readOnly) setEditing(false);
  }

  async function hold(held: boolean) {
    const result = await mutate(() => apiFetch<TransactionLine>(orgId, `/transactions/${transaction.id}/lines/${line.id}/loyalty`, { method: "POST", body: { held } }));
    if (result !== null && !result.ok) report(classify(result.error), "save");
  }

  async function remove() {
    setDeleting(true);
    // The version shown on screen is the one the user decided on.
    const result = await mutate(() =>
      apiFetch<void>(orgId, `/transactions/${transaction.id}/lines/${line.id}`, { method: "DELETE", ifMatch: line.version }),
    );
    setDeleting(false);
    if (result !== null && !result.ok) report(classify(result.error), "save");
  }

  if (editing && !readOnly) {
    return (
      <tr data-testid="line-editor-row" data-line-id={line.id}>
        <td colSpan={11} className="py-3">
          <LineEditor line={line} ordinal={ordinal} onClose={() => setEditing(false)} />
        </td>
      </tr>
    );
  }

  return (
    <>
    <tr data-testid="line-row" data-line-id={line.id} data-version={line.version} aria-busy={deleting || undefined} className="border-b border-zinc-200 align-top dark:border-zinc-800">
      <td className="py-1 pr-3">{ordinal}</td>
      <td className="py-1 pr-3" data-testid="line-description">
        {line.description}
        {line.kind === "service" && line.performed_at && (
          <ServiceSummary subject={line.subject_label} when={formatDay(line.performed_at, timeZone)} by={line.performed_by_name} notes={line.notes} />
        )}
        {fulfilled && (
          <span className="block text-xs text-zinc-600 dark:text-zinc-400" data-testid="line-fulfillment">
            {t.delivered(trimQuantity(fulfilled.delivered))}
            {fulfilled.backordered !== "0.000" && (
              <>
                {" "}
                · {t.backordered(trimQuantity(fulfilled.backordered), t.fulfillment[fulfilled.state], fulfilled.fulfilled_later !== "0.000" ? trimQuantity(fulfilled.fulfilled_later) : null)}
              </>
            )}
          </span>
        )}
        {!readOnly && line.loyalty_overdue && (
          <span className="mt-1 flex flex-wrap items-center gap-2 text-xs" data-testid="loyalty-warning">
            <span className="tone-warning tone-text">{t.loyaltyOverdue}</span>
            <Button type="button" variant="tonal" disabled={busy} onClick={() => void hold(true)}>
              {t.holdReward}
            </Button>
          </span>
        )}
        {!readOnly && line.loyalty_held && (
          <span className="mt-1 flex flex-wrap items-center gap-2 text-xs" data-testid="loyalty-held">
            <span className="tone-warning tone-text">{t.rewardHeld}</span>
            <Button type="button" variant="tonal" disabled={busy} onClick={() => void hold(false)}>
              {t.useReward}
            </Button>
          </span>
        )}
        {shortage && (
          <span className="block text-xs tone-warning tone-text" data-testid="stock-warning">
            {t.shortage(
              trimQuantity(shortage.available),
              trimQuantity(shortage.requested),
              shortage.allocated !== "0.000" ? trimQuantity(shortage.allocated) : null,
              trimQuantity(shortage.shortage),
              shortage.incoming !== "0.000" ? trimQuantity(shortage.incoming) : null,
            )}
          </span>
        )}
      </td>
      <td className="py-1 pr-3 text-right" data-testid="line-quantity"><DecimalText value={line.quantity} /></td>
      <td className="py-1 pr-3 text-right" data-testid="line-price">
        <DecimalText value={line.unit_price_ex_vat} />
        <DiscountSteps list={line.list_unit_price} catalog={line.catalog_discount_percent} customer={line.customer_discount_percent} line={line.line_discount_percent} loyalty={line.loyalty_discount_percent} />
      </td>
      <td className="py-1 pr-3 text-right" data-testid="line-vat-rate"><DecimalText value={line.vat_rate} /></td>
      <td className="py-1 pr-3 text-right" data-testid="line-net"><DecimalText value={line.net_amount} /></td>
      <td className="py-1 pr-3 text-right" data-testid="line-vat"><DecimalText value={line.vat_amount} /></td>
      <td className="py-1 pr-3 text-right" data-testid="line-gross"><DecimalText value={line.gross_amount} /></td>
      <td className="py-1 pr-3" data-testid="line-item">
        {line.item_id ? (
          <Link href={`/o/${orgId}/catalog/${line.item_id}`} className="underline">
            {t.catalogItem}
          </Link>
        ) : (
          <span className="text-zinc-500">{t.adhoc}</span>
        )}
      </td>
      <td className="py-1">
        {!readOnly && (
          <span className="flex flex-wrap items-center gap-2">
            <Button type="button" disabled={busy} onClick={() => setEditing(true)} data-testid="edit-line">
              {t.edit}
            </Button>
            <ConfirmButton
              label={deleting ? t.deleting : t.delete}
              question={t.deleteQuestion}
              confirmLabel={t.deleteConfirm}
              disabled={busy}
              onConfirm={() => void remove()}
              testId="delete-line"
            />
          </span>
        )}
      </td>
    </tr>
    <LineFields line={line} ordinal={ordinal} />
    </>
  );
}
