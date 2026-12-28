"use client";

import type { ItemAvailability } from "@/lib/api/types";
import { useLanguage } from "@/lib/i18n/language";
import { CATALOG } from "@/lib/i18n/catalog";

const TONES: Record<ItemAvailability["states"][number], string> = { out_of_stock: "tone-danger", low_stock: "tone-warning", backordered: "tone-purple", incoming: "tone-info" };

/** A product's stock states as the backend decided them; several can show at once ("Low stock", "Incoming"). */
export function StockBadges({ states }: { states: ItemAvailability["states"] }) {
  const t = CATALOG[useLanguage()].stock;
  if (states.length === 0) return <span className="badge tone-success">{t.inStock}</span>;
  return (
    // One line, never wrapped: a wrapped "Out of / stock" pair made a table row look like two rows.
    <span className="inline-flex gap-1 whitespace-nowrap">
      {states.map((state) => (
        <span key={state} data-testid={`stock-state-${state}`} className={`badge ${TONES[state]}`}>
          {t.badges[state]}
        </span>
      ))}
    </span>
  );
}
