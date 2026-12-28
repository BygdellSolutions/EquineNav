import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { OrgScope } from "@/components/shell/org-context";
import { describeProblem } from "@/features/transactions/failures";
import { TransactionCreateForm } from "@/features/transactions/TransactionCreateForm";
import { TransactionStatusBadge } from "@/features/transactions/TransactionStatusBadge";
import { LanguageProvider } from "@/lib/i18n/language";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

describe("orders in Swedish", () => {
  it("has a Swedish new-order form, status badge and completion problem", () => {
    render(
      <LanguageProvider language="sv">
        <OrgScope orgId="a">
          <TransactionCreateForm today="2026-12-28" />
          <TransactionStatusBadge status="completed" invoice="partly" />
        </OrgScope>
      </LanguageProvider>,
    );
    expect(screen.getByRole("button", { name: "Skapa order" })).toBeInTheDocument();
    expect(screen.getByText("Delfakturerad")).toBeInTheDocument();
    expect(describeProblem({ entity_type: "transaction", entity_id: "t", field: "x", code: "required", label: "Ägare", message: "måste anges" }, [], "sv")).toBe("Order · Ägare: måste anges");
  });
});
