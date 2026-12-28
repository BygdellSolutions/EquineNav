import { PaginationLinks } from "@/components/ui/PaginationLinks";

/** Previous / next links. `hrefFor(page)` builds the address (see listHref). */
export function Pagination({ page, hasNext, hrefFor }: { page: number; hasNext: boolean; hrefFor: (page: number) => string }) {
  if (page === 1 && !hasNext) return null;
  return <PaginationLinks page={page} previous={page > 1 ? hrefFor(page - 1) : null} next={hasNext ? hrefFor(page + 1) : null} />;
}
