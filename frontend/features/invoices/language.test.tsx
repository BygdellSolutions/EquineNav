import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { InvoiceStatusBadge } from "@/features/invoices/InvoiceStatusBadge";
import { ReturnCell } from "@/features/invoices/ReturnCell";
import { LanguageProvider } from "@/lib/i18n/language";

describe("invoices in Swedish", () => {
  it("names an invoice's state and its open return", () => {
    render(
      <LanguageProvider language="sv">
        <InvoiceStatusBadge status="issued" paymentStatus="partially_paid" overdue />
        <ReturnCell invoice={{ return_follow_up_on: null, return_follow_up_due: false }} today="2026-12-28" />
      </LanguageProvider>,
    );
    expect(screen.getByTestId("invoice-status")).toHaveTextContent("Delbetald");
    expect(screen.getByTestId("invoice-overdue")).toHaveTextContent("Förfallen");
    expect(screen.getByTestId("return-box")).toHaveTextContent("Öppen");
  });
});
