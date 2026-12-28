"use client";

import { useState } from "react";

import { ServiceList } from "@/components/history/ServiceList";
import { Button, ButtonIcon, ICONS } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { CustomerBought } from "@/features/customers/CustomerBought";
import { CustomerHorses } from "@/features/customers/CustomerHorses";
import { CustomerOrders } from "@/features/customers/CustomerOrders";
import type { BoughtLine, Horse, InvoiceStateOfOrder, ServiceRecord, TransactionSummary } from "@/lib/api/types";
import { useLanguage } from "@/lib/i18n/language";
import { CUSTOMERS } from "@/lib/i18n/customers";

type Window = "horses" | "orders" | "bought" | "services";

/**
 * What belongs to a customer besides its own information, as tinted buttons (beside "Deactivate customer") that open pop-up windows, the
 * way an invoice, a catalog item and a horse do: the horses, the orders, the products and other lines bought and the services billed, each
 * with how many there are. The windows hold the very same sections as before.
 */
export function CustomerDialogs({
  orgId,
  customerId,
  owned,
  stabled,
  horseCount,
  orders,
  ordersHaveMore,
  invoices,
  bought,
  services,
  canWrite,
  timeZone,
}: {
  orgId: string;
  customerId: string;
  owned: Horse[];
  stabled: Horse[];
  /** How many horses the Horses window lists (an owned horse that also stands at their stable counts once). */
  horseCount: number;
  orders: TransactionSummary[];
  ordersHaveMore: boolean;
  invoices: InvoiceStateOfOrder[];
  bought: BoughtLine[];
  services: ServiceRecord[];
  canWrite: boolean;
  timeZone: string | null;
}) {
  const t = CUSTOMERS[useLanguage()];
  const [open, setOpen] = useState<Window | null>(null);
  const close = () => setOpen(null);
  return (
    <>
      <Button type="button" variant="tonal" onClick={() => setOpen("horses")} data-testid="open-horses">
        <ButtonIcon path={ICONS.horse} />
        {t.horses.button(horseCount)}
      </Button>
      <Button type="button" variant="tonal" onClick={() => setOpen("orders")} data-testid="open-orders">
        <ButtonIcon path={ICONS.invoice} />
        {`${ordersHaveMore ? t.orders.latest : t.orders.title} (${orders.length})`}
      </Button>
      <Button type="button" variant="tonal" onClick={() => setOpen("bought")} data-testid="open-bought">
        <ButtonIcon path={ICONS.stock} />
        {t.bought.button(bought.length)}
      </Button>
      <Button type="button" variant="tonal" onClick={() => setOpen("services")} data-testid="open-services">
        <ButtonIcon path={ICONS.service} />
        {t.services.button(services.length)}
      </Button>
      <Modal open={open === "horses"} onClose={close} title={t.horses.title} testId="horses-dialog" wide>
        <CustomerHorses orgId={orgId} customerId={customerId} owned={owned} stabled={stabled} canWrite={canWrite} bare />
      </Modal>
      <Modal open={open === "orders"} onClose={close} title={ordersHaveMore ? t.orders.latest : t.orders.title} testId="orders-dialog" wide>
        <CustomerOrders orgId={orgId} customerId={customerId} orders={orders} invoices={invoices} hasMore={ordersHaveMore} bare />
      </Modal>
      <Modal open={open === "bought"} onClose={close} title={t.bought.title} testId="bought-dialog" wide>
        <CustomerBought orgId={orgId} lines={bought} bare />
      </Modal>
      <Modal open={open === "services"} onClose={close} title={t.services.title} testId="services-dialog" wide>
        <ServiceList orgId={orgId} services={services} timeZone={timeZone} title={t.services.title} bare />
      </Modal>
    </>
  );
}
