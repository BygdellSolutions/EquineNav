"use client";

import { useState } from "react";

import { Button, ButtonIcon, ICONS } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { BackordersPanel } from "@/features/catalog/BackordersPanel";
import { IncomingPanel } from "@/features/catalog/IncomingPanel";
import { ItemDiscounts } from "@/features/catalog/ItemDiscounts";
import { LoyaltyPanel } from "@/features/catalog/LoyaltyPanel";
import { StockPanel } from "@/features/catalog/StockPanel";
import { trimQuantity } from "@/lib/decimal";
import type { Backorder, Incoming, ItemAvailability, ItemDiscount, LoyaltyRule, Stock } from "@/lib/api/types";
import { useLanguage } from "@/lib/i18n/language";
import { CATALOG } from "@/lib/i18n/catalog";

type Window = "stock" | "backorders" | "incoming" | "discounts" | "loyalty";

/**
 * What is done to a catalog item besides editing it, as buttons that open pop-up windows (the same way as on an invoice): "Stock" (on hand,
 * the change form and the movements), "Backorders" (only while some wait for stock), "Incoming" (deliveries on their way) and "Campaign
 * discounts" (a service also has "Loyalty card"). The windows hold the very same panels as before. Stock, Backorders and Incoming exist only for an item that tracks stock.
 * A link ending in `#backorders` (from the inventory page) opens the Backorders window.
 */
export function ItemDialogs({
  itemId,
  tracksStock,
  stock,
  figures,
  backorders,
  incoming,
  discounts,
  loyalty,
  canWriteRecords,
  canManageDiscounts,
  timeZone,
}: {
  itemId: string;
  tracksStock: boolean;
  stock: Stock;
  figures: ItemAvailability | null;
  backorders: Backorder[];
  incoming: Incoming[];
  discounts: ItemDiscount[];
  /** The service's card (null: none). Left out for what is not a service. */
  loyalty?: LoyaltyRule | null;
  canWriteRecords: boolean;
  canManageDiscounts: boolean;
  timeZone: string | null;
}) {
  const all = CATALOG[useLanguage()];
  const t = all.dialogs;
  const [open, setOpen] = useState<Window | null>(() =>
    tracksStock && typeof window !== "undefined" && window.location.hash === "#backorders" ? "backorders" : null,
  );
  const close = () => setOpen(null);
  const onTheWay = incoming.filter((delivery) => delivery.state === "expected" || delivery.state === "partially_received").length;
  return (
    <>
      <>
        {tracksStock && (
          <Button type="button" variant="tonal" onClick={() => setOpen("stock")} data-testid="open-stock">
            <ButtonIcon path={ICONS.stock} />
            {t.stockButton(trimQuantity(stock.on_hand))}
          </Button>
        )}
        {tracksStock && backorders.length > 0 && (
          <Button type="button" variant="tonal" onClick={() => setOpen("backorders")} data-testid="open-backorders">
            <ButtonIcon path={ICONS.returns} />
            {t.backordersButton(backorders.length)}
          </Button>
        )}
        {tracksStock && (
          <Button type="button" variant="tonal" onClick={() => setOpen("incoming")} data-testid="open-incoming">
            <ButtonIcon path={ICONS.incoming} />
            {onTheWay > 0 ? t.incomingButton(onTheWay) : t.incoming}
          </Button>
        )}
        <Button type="button" variant="tonal" onClick={() => setOpen("discounts")} data-testid="open-discounts">
          <ButtonIcon path={ICONS.discount} />
          {discounts.length > 0 ? t.discountsButton(discounts.length) : t.discounts}
        </Button>
        {loyalty !== undefined && (
          <Button type="button" variant="tonal" onClick={() => setOpen("loyalty")} data-testid="open-loyalty">
            <ButtonIcon path={ICONS.discount} />
            {loyalty === null ? t.loyalty : t.loyaltyButton(all.loyalty.rule(loyalty.visits, trimQuantity(loyalty.percent)))}
          </Button>
        )}
      </>
      {tracksStock && (
        <>
          <Modal open={open === "stock"} onClose={close} title={t.stock} testId="stock-dialog">
            <StockPanel itemId={itemId} stock={stock} figures={figures} canAdjust={canWriteRecords} timeZone={timeZone} bare />
          </Modal>
          <Modal open={open === "backorders"} onClose={close} title={t.backorders} testId="backorders-dialog">
            <BackordersPanel itemId={itemId} backorders={backorders} canAllocate={canWriteRecords} bare />
          </Modal>
          <Modal open={open === "incoming"} onClose={close} title={t.incoming} testId="incoming-dialog">
            <IncomingPanel itemId={itemId} incoming={incoming} canWrite={canWriteRecords} timeZone={timeZone} bare />
          </Modal>
        </>
      )}
      <Modal open={open === "discounts"} onClose={close} title={t.discounts} testId="discounts-dialog">
        <ItemDiscounts itemId={itemId} discounts={discounts} canManage={canManageDiscounts} bare />
      </Modal>
      {loyalty !== undefined && (
        <Modal open={open === "loyalty"} onClose={close} title={t.loyalty} testId="loyalty-dialog">
          <LoyaltyPanel itemId={itemId} rule={loyalty} canManage={canManageDiscounts} />
        </Modal>
      )}
    </>
  );
}
