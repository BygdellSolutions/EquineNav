import type { Incoming } from "@/lib/api/types";

/** A delivery's badge tone: on its way (blue, like "Incoming" stock), partway (purple), arrived (green), cancelled (grey). The words are in lib/i18n/catalog. */
export const DELIVERY_TONES: Record<Incoming["state"], string> = {
  expected: "tone-info",
  partially_received: "tone-purple",
  received: "tone-success",
  cancelled: "tone-neutral",
};
