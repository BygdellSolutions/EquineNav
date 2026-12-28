/** Invoice rules for display in a plain module (not a client component), so server pages can use them too. The words are in lib/i18n. */
import type { Invoice, ReturnState } from "@/lib/api/types";

/** An issued invoice still owing money whose due date has passed (the backend's "overdue" payment filter). `today` is the organization's day. */
export function isOverdue(invoice: Pick<Invoice, "status" | "due_date" | "payment_status" | "credit_status">, today: string): boolean {
  // The server's payment state is already after credit notes; no amounts are compared here.
  return invoice.status === "issued" && invoice.due_date !== null && invoice.due_date < today && invoice.payment_status !== "paid" && invoice.credit_status !== "credited";
}

/** An open return case: one look wherever it is shown (the invoice's badges, the invoice list's Return column). */
export const RETURN_OPEN_CLASS = "badge tone-orange";

/** The badge tone of each return state: waiting on us (amber), approved and about to be credited (blue), done (green), turned down (grey). */
export const RETURN_TONES: Record<ReturnState, string> = {
  requested: "tone-warning",
  goods_received: "tone-warning",
  approved: "tone-info",
  rejected: "tone-neutral",
  credited: "tone-success",
};

export const PAYMENT_METHODS = ["bankgiro", "plusgiro", "bank_transfer", "swish", "card", "cash", "other"] as const;
