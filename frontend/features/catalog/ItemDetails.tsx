"use client";

import { DecimalText } from "@/components/ui/DecimalText";
import { DetailList } from "@/components/ui/DetailList";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { LoyaltyBadge } from "@/features/catalog/LoyaltyPanel";
import type { Item, LoyaltyRule } from "@/lib/api/types";
import { formatShortDate } from "@/lib/dates";
import { trimQuantity } from "@/lib/decimal";
import { useLanguage } from "@/lib/i18n/language";
import { CATALOG } from "@/lib/i18n/catalog";

/** A catalog item for someone who may read it but not change it. Amounts are the backend's strings. */
export function ItemDetails({ item, loyalty = null }: { item: Item; loyalty?: LoyaltyRule | null }) {
  const all = CATALOG[useLanguage()];
  const t = all.details;
  return (
    <DetailList
      testId="record-details"
      details={[
        { label: all.type, value: all.types[item.type] },
        { label: t.articleNumber, value: item.sku },
        { label: t.name, value: item.name },
        { label: t.description, value: item.description },
        // The same order and meaning as the catalog's price columns: every price excl. VAT except "Incl. VAT".
        { label: all.columns.basePrice, value: <DecimalText value={item.price_ex_vat} />, testId: "detail-price" },
        {
          label: all.columns.promotion,
          value: item.current_discount ? `−${trimQuantity(item.current_discount.percent)}%` : "—",
          testId: "detail-current-discount",
        },
        {
          label: all.columns.duration,
          value: item.current_discount
            ? `${formatShortDate(item.current_discount.starts_on)} – ${item.current_discount.ends_on ? formatShortDate(item.current_discount.ends_on) : all.noEndDate}`
            : "—",
          testId: "detail-promotion-duration",
        },
        {
          label: all.columns.currentPrice,
          value: item.current_price_ex_vat !== null ? <DecimalText value={item.current_price_ex_vat} /> : null,
          testId: "detail-current-price",
        },
        { label: all.columns.vat, value: `${trimQuantity(item.vat_rate)}%` },
        {
          label: all.columns.incVat,
          value: item.current_price_inc_vat !== null ? <DecimalText value={item.current_price_inc_vat} /> : null,
          testId: "detail-price-inc-vat",
        },
        ...(item.type === "product"
          ? [
              {
                label: t.stock,
                value: item.track_stock ? t.tracked : t.untracked,
              },
            ]
          : []),
        ...(item.track_stock
          ? [{ label: t.threshold, value: item.low_stock_threshold }]
          : []),
        ...(item.type === "service" ? [{ label: all.columns.loyalty, value: <LoyaltyBadge rule={loyalty} />, testId: "detail-loyalty" }] : []),
        { label: all.columns.status, value: <StatusBadge active={item.active} /> },
      ]}
    />
  );
}
