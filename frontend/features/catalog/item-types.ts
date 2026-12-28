import type { ItemType } from "@/lib/api/types";

/** The catalog's item types in display order (a plain module: server pages and client forms both read it). The words are in lib/i18n/catalog. */
export const ITEM_TYPES: ItemType[] = ["service", "product", "charge"];
