import Link from "next/link";

import { BACKORDER_TONES } from "@/features/catalog/backorder-labels";
import { StockBadges } from "@/features/catalog/StockBadges";
import { SupplierName } from "@/features/suppliers/SupplierName";
import { readActiveRole } from "@/lib/active-role";
import type { Backorder, Incoming, StockItem } from "@/lib/api/types";
import { canWriteRecords } from "@/lib/roles";
import { serverRead } from "@/lib/server-api";
import { trimQuantity } from "@/lib/decimal";
import { BUTTON_VARIANTS } from "@/components/ui/Button";
import { CONTROL, FILTER_LABEL, SearchField } from "@/components/ui/controls";
import { SortHeader } from "@/components/ui/SortHeader";
import { sortRows, tableSort, type SortValue } from "@/lib/table-sort";
import { orgLanguage } from "@/lib/i18n/server";
import { CATALOG } from "@/lib/i18n/catalog";

const STATES = ["", "in_stock", "low_stock", "out_of_stock", "backordered", "incoming"] as const;
const PRODUCT_SORTS = ["name", "sku", "on_hand", "allocated", "committed", "available", "incoming", "low_stock_threshold"];
const BACKLOG_SORTS: Record<string, (r: Backorder) => SortValue> = {
  number: (r) => ({ number: r.transaction_number }),
  date: (r) => ({ text: r.transaction_date }),
  customer: (r) => ({ text: r.customer_name }),
  product: (r) => ({ text: r.item_name }),
  waiting: (r) => ({ decimal: r.remaining }),
  state: (r) => ({ text: r.state }),
};
const INCOMING_SORTS: Record<string, (r: Incoming) => SortValue> = {
  expected: (r) => ({ text: r.expected_on }),
  product: (r) => ({ text: r.item_name }),
  quantity: (r) => ({ decimal: r.quantity }),
  received: (r) => ({ decimal: r.received }),
  remaining: (r) => ({ decimal: r.remaining }),
  supplier: (r) => ({ text: r.supplier?.name ?? null }),
  reference: (r) => ({ text: r.reference }),
};

function one(value: string | string[] | undefined): string {
  return typeof value === "string" ? value : "";
}

/**
 * The organization's stock at a glance: every product that tracks stock with what is on hand, promised, available and
 * on its way; then the open backorders (oldest first) and the deliveries on their way. Counting, receiving and
 * allocating happen on each product's page, where the stock they change is shown.
 */
export default async function InventoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ orgId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { orgId } = await params;
  const all = CATALOG[await orgLanguage(orgId)];
  const t = all.inventory;
  const stateLabel = (value: (typeof STATES)[number]) => (value === "" ? all.all : value === "in_stock" ? all.stock.inStock : all.stock.badges[value]);
  const canWrite = canWriteRecords(await readActiveRole(orgId));
  const raw = await searchParams;
  const q = one(raw.q).trim();
  const state = STATES.some((entry) => entry === one(raw.state)) ? one(raw.state) : "";
  const base = `/o/${orgId}/inventory`;
  // Products are sorted by the backend (their figures are computed there); the two smaller tables on the page.
  const productSort = tableSort(raw, base, PRODUCT_SORTS, "sort");
  const backlogSort = tableSort(raw, base, Object.keys(BACKLOG_SORTS), "backlog");
  const incomingSort = tableSort(raw, base, Object.keys(INCOMING_SORTS), "incoming");
  const query = new URLSearchParams({
    ...(q ? { q } : {}),
    ...(state ? { state } : {}),
    ...(productSort.sort ? { sort: productSort.sort, dir: productSort.dir } : {}),
  }).toString();
  const [items, backorders, incoming] = await Promise.all([
    serverRead<StockItem[]>(orgId, "/api/inventory/items", query ? `?${query}` : ""),
    serverRead<Backorder[]>(orgId, "/api/inventory/backorders"),
    serverRead<Incoming[]>(orgId, "/api/inventory/incoming"),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-[28px] leading-tight font-semibold tracking-tight">{t.title}</h1>
      <section aria-label={all.stock.title} className="panel flex flex-col gap-2">
        <h2 className="text-lg font-semibold">{all.stock.title}</h2>
        <p className="text-xs text-zinc-500">
          {t.explain}
        </p>
        <form action={`/o/${orgId}/inventory`} className="flex flex-wrap items-end gap-3">
          <label className={FILTER_LABEL}>
            {t.search}
            <SearchField name="q" defaultValue={q} placeholder={t.searchPlaceholder} />
          </label>
          <label className={FILTER_LABEL}>
            {t.state}
            <select name="state" defaultValue={state} className={CONTROL}>
              {STATES.map((value) => (
                <option key={value} value={value}>
                  {stateLabel(value)}
                </option>
              ))}
            </select>
          </label>
          {productSort.sort && <input type="hidden" name="sort" value={productSort.sort} />}
          {productSort.sort && productSort.dir === "desc" && <input type="hidden" name="sort_dir" value="desc" />}
          <button type="submit" className={BUTTON_VARIANTS.primary}>
            {t.show}
          </button>
        </form>
        {items.length === 0 ? (
          <p className="text-sm text-zinc-500" data-testid="no-stock-items">
            {q || state ? t.noMatch : t.none}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm whitespace-nowrap" data-testid="stock-table">
              <thead>
                <tr className="border-b border-zinc-300 dark:border-zinc-700">
                  <SortHeader label={t.columns.product} sortKey="name" current={productSort.sort} dir={productSort.dir} href={productSort.hrefs.name} />
                  <SortHeader label={t.columns.sku} sortKey="sku" current={productSort.sort} dir={productSort.dir} href={productSort.hrefs.sku} />
                  <SortHeader label={t.columns.onHand} sortKey="on_hand" current={productSort.sort} dir={productSort.dir} href={productSort.hrefs.on_hand} align="right" />
                  <SortHeader label={t.columns.allocated} sortKey="allocated" current={productSort.sort} dir={productSort.dir} href={productSort.hrefs.allocated} align="right" title={t.allocatedTitle} />
                  <SortHeader label={t.columns.committed} sortKey="committed" current={productSort.sort} dir={productSort.dir} href={productSort.hrefs.committed} align="right" title={t.committedTitle} />
                  <SortHeader label={t.columns.available} sortKey="available" current={productSort.sort} dir={productSort.dir} href={productSort.hrefs.available} align="right" />
                  <SortHeader label={t.columns.incoming} sortKey="incoming" current={productSort.sort} dir={productSort.dir} href={productSort.hrefs.incoming} align="right" />
                  <SortHeader label={t.columns.lowBelow} sortKey="low_stock_threshold" current={productSort.sort} dir={productSort.dir} href={productSort.hrefs.low_stock_threshold} align="right" />
                  <th className="py-1">{t.columns.state}</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.item_id} data-testid="stock-row" className="border-b border-zinc-200 dark:border-zinc-800">
                    <td className="py-1 pr-4">
                      <Link href={`/o/${orgId}/catalog/${item.item_id}`} className="underline">
                        {item.name}
                      </Link>
                    </td>
                    <td className="py-1 pr-4">{item.sku}</td>
                    <td className="py-1 pr-4 text-right" data-testid="stock-row-on-hand">
                      {trimQuantity(item.on_hand)}
                    </td>
                    <td className="py-1 pr-4 text-right" data-testid="stock-row-allocated">
                      {trimQuantity(item.allocated)}
                    </td>
                    <td className="py-1 pr-4 text-right">
                      {trimQuantity(item.committed)}
                    </td>
                    <td className="py-1 pr-4 text-right" data-testid="stock-row-available">
                      {trimQuantity(item.available)}
                    </td>
                    <td className="py-1 pr-4 text-right">
                      {trimQuantity(item.incoming)}
                    </td>
                    <td className="py-1 pr-4 text-right">{item.low_stock_threshold ? trimQuantity(item.low_stock_threshold) : null}</td>
                    <td className="py-1">
                      <StockBadges states={item.states} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section aria-label={all.backorders.title} className="panel flex flex-col gap-2">
        <h2 className="text-lg font-semibold">{all.backorders.title}</h2>
        {backorders.length === 0 ? (
          <p className="text-sm text-zinc-500" data-testid="no-backorders">
            {all.backorders.none}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="text-left text-sm whitespace-nowrap">
              <thead>
                <tr className="border-b border-zinc-300 dark:border-zinc-700">
                  <SortHeader label={all.backorders.orderNumber} sortKey="number" current={backlogSort.sort} dir={backlogSort.dir} href={backlogSort.hrefs.number} align="right" />
                  <SortHeader label={all.backorders.completed} sortKey="date" current={backlogSort.sort} dir={backlogSort.dir} href={backlogSort.hrefs.date} />
                  <SortHeader label={all.backorders.customer} sortKey="customer" current={backlogSort.sort} dir={backlogSort.dir} href={backlogSort.hrefs.customer} />
                  <SortHeader label={all.backorders.product} sortKey="product" current={backlogSort.sort} dir={backlogSort.dir} href={backlogSort.hrefs.product} />
                  <SortHeader label={all.backorders.waiting} sortKey="waiting" current={backlogSort.sort} dir={backlogSort.dir} href={backlogSort.hrefs.waiting} align="right" />
                  <SortHeader label={all.backorders.state} sortKey="state" current={backlogSort.sort} dir={backlogSort.dir} href={backlogSort.hrefs.state} />
                  {canWrite && <th className="py-1" aria-label={all.backorders.deliver} />}
                </tr>
              </thead>
              <tbody>
                {sortRows(backorders, backlogSort, BACKLOG_SORTS).map((backorder) => (
                  <tr key={backorder.fulfillment_id} data-testid="backlog-row" className="border-b border-zinc-200 dark:border-zinc-800">
                    <td className="py-1 pr-4 text-right" data-testid="order-number">
                      <Link href={`/o/${orgId}/transactions/${backorder.transaction_id}`} className="underline">
                        {backorder.transaction_number}
                      </Link>
                    </td>
                    <td className="py-1 pr-4" data-testid="order-date">
                      {backorder.transaction_date}
                    </td>
                    <td className="py-1 pr-4">{backorder.customer_name}</td>
                    <td className="py-1 pr-4">
                      <Link href={`/o/${orgId}/catalog/${backorder.item_id}`} className="underline">
                        {backorder.item_name}
                      </Link>
                    </td>
                    <td className="py-1 pr-4 text-right" data-testid="backlog-waiting">
                      {trimQuantity(backorder.remaining)}
                    </td>
                    <td className="py-1 pr-4">
                      <span className={`badge ${BACKORDER_TONES[backorder.state]}`}>{all.backorders.states[backorder.state]}</span>
                    </td>
                    {canWrite && (
                      // Delivering happens on the product's page, where its stock and every customer waiting for it are shown.
                      <td className="py-1">
                        <Link href={`/o/${orgId}/catalog/${backorder.item_id}#backorders`} className="underline" data-testid="backlog-deliver">
                          {all.backorders.deliver}
                        </Link>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section aria-label={all.incoming.title} className="panel flex flex-col gap-2">
        <h2 className="text-lg font-semibold">{all.incoming.title}</h2>
        {incoming.length === 0 ? (
          <p className="text-sm text-zinc-500" data-testid="no-incoming-overview">
            {all.incoming.nothing}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="text-left text-sm whitespace-nowrap">
              <thead>
                <tr className="border-b border-zinc-300 dark:border-zinc-700">
                  <SortHeader label={all.incoming.expected} sortKey="expected" current={incomingSort.sort} dir={incomingSort.dir} href={incomingSort.hrefs.expected} />
                  <SortHeader label={all.incoming.product} sortKey="product" current={incomingSort.sort} dir={incomingSort.dir} href={incomingSort.hrefs.product} />
                  <SortHeader label={all.incoming.ordered} sortKey="quantity" current={incomingSort.sort} dir={incomingSort.dir} href={incomingSort.hrefs.quantity} align="right" />
                  <SortHeader label={all.incoming.received} sortKey="received" current={incomingSort.sort} dir={incomingSort.dir} href={incomingSort.hrefs.received} align="right" />
                  <SortHeader label={all.incoming.remaining} sortKey="remaining" current={incomingSort.sort} dir={incomingSort.dir} href={incomingSort.hrefs.remaining} align="right" />
                  <SortHeader label={all.incoming.supplier} sortKey="supplier" current={incomingSort.sort} dir={incomingSort.dir} href={incomingSort.hrefs.supplier} />
                  <SortHeader label={all.incoming.reference} sortKey="reference" current={incomingSort.sort} dir={incomingSort.dir} href={incomingSort.hrefs.reference} />
                </tr>
              </thead>
              <tbody>
                {sortRows(incoming, incomingSort, INCOMING_SORTS).map((row) => (
                  <tr key={row.id} data-testid="incoming-overview-row" className="border-b border-zinc-200 dark:border-zinc-800">
                    <td className="py-1 pr-4">{row.expected_on ?? <span className="text-zinc-500">{all.incoming.notGiven}</span>}</td>
                    <td className="py-1 pr-4">
                      <Link href={`/o/${orgId}/catalog/${row.item_id}`} className="underline">
                        {row.item_name}
                      </Link>
                    </td>
                    <td className="py-1 pr-4 text-right" data-testid="incoming-overview-ordered">
                      {trimQuantity(row.quantity)}
                    </td>
                    <td className="py-1 pr-4 text-right" data-testid="incoming-overview-received">
                      {trimQuantity(row.received)}
                    </td>
                    <td className="py-1 pr-4 text-right" data-testid="incoming-overview-remaining">
                      {trimQuantity(row.remaining)}
                    </td>
                    <td className="py-1 pr-4">
                      <SupplierName orgId={orgId} supplier={row.supplier} />
                    </td>
                    <td className="py-1 pr-4">{row.reference}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
