"use client";

import type { ReactNode } from "react";

import { BUTTON_VARIANTS } from "@/components/ui/Button";
import { CONTROL, FILTER_LABEL, SearchField } from "@/components/ui/controls";
import type { ListParams } from "@/lib/list-params";
import { useLanguage } from "@/lib/i18n/language";
import { COMMON } from "@/lib/i18n/common";


/**
 * Search and filters as a plain GET form: submitting it loads the list address with the
 * chosen parameters, so the URL (not hidden client state) is what the page shows. Works
 * without any client JavaScript. Changing a filter starts again at page 1.
 */
export function ListFilters({
  action,
  params,
  children,
  search = true,
  activeStatus = true,
}: {
  action: string;
  params: ListParams;
  children?: ReactNode;
  /** The free-text search box (a list whose backend has no `q` turns it off). */
  search?: boolean;
  /** The Active/Inactive filter (records with a lifecycle status of their own turn it off). */
  activeStatus?: boolean;
}) {
  const t = COMMON[useLanguage()];
  return (
    <form action={action} method="get" role="search" aria-label={t.filter} className="flex flex-wrap items-end gap-3">
      {search && (
        <label className={FILTER_LABEL}>
          {t.search}
          <SearchField name="q" type="search" defaultValue={params.q} maxLength={255} placeholder={t.search} />
        </label>
      )}
      {children}
      {/* Filtering keeps the column the list is sorted by. */}
      {params.sort && <input type="hidden" name="sort" value={params.sort} />}
      {params.sort && params.dir === "desc" && <input type="hidden" name="dir" value="desc" />}
      {activeStatus && (
        <label className={FILTER_LABEL}>
          {t.status}
          <select name="active" defaultValue={params.active} className={CONTROL}>
            <option value="all">{t.all}</option>
            <option value="active">{t.active}</option>
            <option value="inactive">{t.inactive}</option>
          </select>
        </label>
      )}
      <button type="submit" className={BUTTON_VARIANTS.primary}>
        {t.apply}
      </button>
      {/* A plain link: clearing the filters is just the bare list address. */}
      <a href={action} className="flex h-9 items-center text-sm text-secondary hover:text-foreground hover:underline">
        {t.clear}
      </a>
    </form>
  );
}
