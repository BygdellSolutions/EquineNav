import type { LoyaltyStatus } from "@/lib/api/types";
import { trimQuantity } from "@/lib/decimal";
import { HORSES } from "@/lib/i18n/horses";
import type { Language } from "@/lib/i18n/types";

/** How far a horse has come on its loyalty cards, for the horse list: "4/6". Nothing for a horse that is not switched on. */
export function HorseStamps({ cards, language }: { cards: LoyaltyStatus["cards"] | undefined; language: Language }) {
  const t = HORSES[language].loyalty;
  if (!cards?.length) return null;
  return (
    <span className="flex gap-2">
      {cards.map((card) => (
        <span
          key={card.item_id}
          className={card.reward_waiting ? "badge tone-success" : undefined}
          title={card.reward_waiting ? t.next(trimQuantity(card.percent)) : card.item_name}
        >
          {`${cards.length > 1 ? `${card.item_name} ` : ""}${card.stamps}/${card.visits}`}
        </span>
      ))}
    </span>
  );
}
