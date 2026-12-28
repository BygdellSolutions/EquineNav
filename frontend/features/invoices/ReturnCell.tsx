"use client";

import { formatShortDate } from "@/lib/dates";
import { dueState } from "@/lib/status";

import { RETURN_OPEN_CLASS } from "./payment-labels";
import { useLanguage } from "@/lib/i18n/language";
import { INVOICES } from "@/lib/i18n/invoices";

/** An open return in the invoice list: one box (Overdue red, Due amber, otherwise Open) and the follow-up date as plain text. */
export function ReturnCell({ invoice, today }: { invoice: { return_follow_up_on: string | null; return_follow_up_due: boolean }; today: string }) {
  const t = INVOICES[useLanguage()].returnBox;
  const urgent = invoice.return_follow_up_due && invoice.return_follow_up_on ? dueState(invoice.return_follow_up_on, today) : null;
  return (
    <span>
      <span data-testid="return-box" className={urgent ? `badge ${urgent.tone}` : RETURN_OPEN_CLASS}>
        {urgent ? (urgent.overdue ? t.overdue : t.due) : t.open}
      </span>
      {invoice.return_follow_up_on ? ` · ${t.followUp(formatShortDate(invoice.return_follow_up_on, today))}` : ""}
    </span>
  );
}
