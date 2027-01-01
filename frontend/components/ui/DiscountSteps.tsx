"use client";

import { DecimalText } from "@/components/ui/DecimalText";
import type { MoneyString, PercentString } from "@/lib/decimal";
import { useLanguage } from "@/lib/i18n/language";
import { COMMON } from "@/lib/i18n/common";

/**
 * The discount layers of a line as stored: the list price, then the catalog discount, the customer discount and the
 * line's own discount, or the loyalty reward that replaces all three. Each value is the backend's string; nothing is calculated here. Nothing is shown for a line
 * without layers.
 */
export function DiscountSteps({
  list,
  catalog,
  customer,
  line = null,
  loyalty = null,
}: {
  list: MoneyString | null;
  catalog: PercentString | null;
  customer: PercentString | null;
  line?: PercentString | null;
  loyalty?: PercentString | null;
}) {
  const t = COMMON[useLanguage()];
  if (list === null || (catalog === null && customer === null && line === null && loyalty === null)) return null;
  return (
    <span className="block text-xs text-zinc-500" data-testid="discount-steps">
      {t.listPrice} <DecimalText value={list} />
      {catalog !== null && (
        <>
          {" "}
          · −<DecimalText value={catalog} />% {t.campaign}
        </>
      )}
      {customer !== null && (
        <>
          {" "}
          · −<DecimalText value={customer} />% {t.customerDiscount}
        </>
      )}
      {line !== null && (
        <>
          {" "}
          · −<DecimalText value={line} />% {t.discount}
        </>
      )}
      {loyalty !== null && (
        <>
          {" "}
          · −<DecimalText value={loyalty} />% {t.loyaltyCard}
        </>
      )}
    </span>
  );
}
