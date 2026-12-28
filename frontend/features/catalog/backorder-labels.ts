import type { Backorder } from "@/lib/api/types";

/** The badge tone of each state: waiting is the open question, ready means someone can deliver now. The words are in lib/i18n/catalog. */
export const BACKORDER_TONES: Record<Backorder["state"], string> = {
  waiting_for_stock: "tone-primary",
  partially_fulfilled: "tone-purple",
  ready_to_fulfill: "tone-success",
  fulfilled: "tone-neutral",
  cancelled: "tone-neutral",
};
