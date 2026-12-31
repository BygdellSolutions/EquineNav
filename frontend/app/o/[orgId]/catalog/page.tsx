import Link from "next/link";

import { PRIMARY_LINK } from "@/components/ui/Button";
import { DecimalText } from "@/components/ui/DecimalText";
import { FILTER_LABEL } from "@/components/ui/controls";
import { EmptyState } from "@/components/ui/EmptyState";
import { ListFilters } from "@/components/ui/ListFilters";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/ui/Pagination";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { YesNo } from "@/components/ui/YesNo";
import { SortHeader } from "@/components/ui/SortHeader";
import { ITEM_TYPES } from "@/features/catalog/item-types";
import { LoyaltyBadge } from "@/features/catalog/LoyaltyPanel";
import { readActiveRole } from "@/lib/active-role";
import type { Item, LoyaltyRule } from "@/lib/api/types";
import {
  backendQuery,
  listHref, sortHref,
  pageOf,
  parseListParams,
} from "@/lib/list-params";
import { canWriteRecords } from "@/lib/roles";
import { serverRead } from "@/lib/server-api";
import { trimQuantity } from "@/lib/decimal";
import { formatShortDate } from "@/lib/dates";
import { orgLanguage } from "@/lib/i18n/server";
import { CATALOG } from "@/lib/i18n/catalog";

const SORTS = ["number", "name", "sku", "type", "price", "promotion", "promotion_ends", "current_price", "price_inc_vat", "vat_rate", "active"] as const;

const TYPES = ITEM_TYPES;

export default async function CatalogPage({
  params,
  searchParams,
}: {
  params: Promise<{ orgId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { orgId } = await params;
  const t = CATALOG[await orgLanguage(orgId)];
  const canWrite = canWriteRecords(await readActiveRole(orgId));
  const list = parseListParams(await searchParams, TYPES, [], {}, SORTS);
  const { rows: items, hasNext } = pageOf(
    await serverRead<Item[]>(orgId, "/api/items", backendQuery(list)),
  );
  const loyalty = new Map((await serverRead<LoyaltyRule[]>(orgId, "/api/loyalty/rules")).map((rule) => [rule.item_id, rule]));
  const base = `/o/${orgId}/catalog`;
  const filtered = list.q !== "" || list.active !== "all" || list.type !== "";

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={t.title}
        description={t.description}
        actions={
        canWrite && (
          <Link
            href={`${base}/new`}
            className={PRIMARY_LINK}
            data-testid="new-item"
          >
            {t.new}
          </Link>
        )
        }
      />

      <div className="panel flex flex-col gap-4">
        <ListFilters action={base} params={list}>
          <label className={FILTER_LABEL}>
            {t.type}
            <select
              name="type"
              defaultValue={list.type}
              className="rounded border border-zinc-400 px-2 py-1 text-sm dark:bg-zinc-900"
            >
              <option value="">{t.all}</option>
              {ITEM_TYPES.map((type) => (
                <option key={type} value={type}>
                  {t.types[type]}
                </option>
              ))}
            </select>
          </label>
        </ListFilters>

        {items.length === 0 ? (
          <EmptyState
            title={filtered ? t.noneMatch : t.none}
            hint={filtered ? t.noneMatchHint : t.noneHint}
            action={!filtered && canWrite ? <Link href={`${base}/new`} className={PRIMARY_LINK}>{t.addFirst}</Link> : undefined}
          />
        ) : (
          // Wide on purpose (many price columns side by side): the table scrolls sideways instead of squeezing cells.
          <div className="overflow-x-auto">
            <table
              data-testid="items-table"
              className="w-full text-left text-sm whitespace-nowrap"
            >
              <thead>
                <tr className="border-b border-zinc-300 dark:border-zinc-700">
                  <SortHeader label={t.columns.number} sortKey="number" current={list.sort} dir={list.dir} href={sortHref(base, list, "number")} align="right" />
                  <SortHeader label={t.columns.product} sortKey="name" current={list.sort} dir={list.dir} href={sortHref(base, list, "name")} />
                  <SortHeader label={t.columns.sku} sortKey="sku" current={list.sort} dir={list.dir} href={sortHref(base, list, "sku")} />
                  <SortHeader label={t.columns.type} sortKey="type" current={list.sort} dir={list.dir} href={sortHref(base, list, "type")} />
                  <SortHeader label={t.columns.basePrice} sortKey="price" current={list.sort} dir={list.dir} href={sortHref(base, list, "price")} align="right" title={t.basePriceTitle} />
                  <SortHeader label={t.columns.promotion} sortKey="promotion" current={list.sort} dir={list.dir} href={sortHref(base, list, "promotion")} />
                  <SortHeader label={t.columns.duration} sortKey="promotion_ends" current={list.sort} dir={list.dir} href={sortHref(base, list, "promotion_ends")} />
                  <SortHeader label={t.columns.currentPrice} sortKey="current_price" current={list.sort} dir={list.dir} href={sortHref(base, list, "current_price")} align="right" title={t.currentPriceTitle} />
                  <SortHeader label={t.columns.vat} sortKey="vat_rate" current={list.sort} dir={list.dir} href={sortHref(base, list, "vat_rate")} align="right" />
                  <SortHeader label={t.columns.incVat} sortKey="price_inc_vat" current={list.sort} dir={list.dir} href={sortHref(base, list, "price_inc_vat")} align="right" title={t.incVatTitle} />
                  <th className="py-1 pr-4">{t.columns.tracksStock}</th>
                  <th className="py-1 pr-4">{t.columns.loyalty}</th>
                  <SortHeader label={t.columns.status} sortKey="active" current={list.sort} dir={list.dir} href={sortHref(base, list, "active")} last />
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr
                    key={item.id}
                    data-testid="item-row"
                    className="border-b border-zinc-200 dark:border-zinc-800"
                  >
                    <td className="py-1 pr-4 text-right" data-testid="record-number">
                      {item.number}
                    </td>
                    <td className="py-1 pr-4">
                      <Link href={`${base}/${item.id}`} className="underline">
                        {item.name}
                      </Link>
                    </td>
                    <td className="py-1 pr-4" data-testid="item-sku">
                      {item.sku}
                    </td>
                    <td className="py-1 pr-4">{t.types[item.type]}</td>
                    {/* Every amount is exactly the string the backend sent: no parsing, rounding or arithmetic here. */}
                    <td className="py-1 pr-4 text-right" data-testid="item-price">
                      <DecimalText value={item.price_ex_vat} />
                    </td>
                    <td className="py-1 pr-4" data-testid="current-discount">
                      {item.current_discount ? (
                        <span className="tone-success tone-text">−{trimQuantity(item.current_discount.percent)}%</span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="py-1 pr-4" data-testid="promotion-duration">
                      {item.current_discount
                        ? `${formatShortDate(item.current_discount.starts_on)} – ${item.current_discount.ends_on ? formatShortDate(item.current_discount.ends_on) : t.noEndDate}`
                        : "—"}
                    </td>
                    <td className="py-1 pr-4 text-right" data-testid="item-current-price">
                      {item.current_price_ex_vat !== null && <DecimalText value={item.current_price_ex_vat} />}
                    </td>
                    <td className="py-1 pr-4 text-right" data-testid="item-vat">
                      {trimQuantity(item.vat_rate)}%
                    </td>
                    <td className="py-1 pr-4 text-right" data-testid="item-price-inc-vat">
                      {item.current_price_inc_vat !== null && <DecimalText value={item.current_price_inc_vat} />}
                    </td>
                    <td className="py-1 pr-4" data-testid="item-tracks-stock">
                      <YesNo yes={item.track_stock} />
                    </td>
                    <td className="py-1 pr-4" data-testid="item-loyalty">
                      <LoyaltyBadge rule={loyalty.get(item.id) ?? null} />
                    </td>
                    <td className="py-1">
                      <StatusBadge active={item.active} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          page={list.page}
          hasNext={hasNext}
          hrefFor={(page) => listHref(base, list, { page })}
        />
      </div>
    </div>
  );
}
