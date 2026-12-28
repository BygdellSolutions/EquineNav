import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { RecordHistory } from "@/components/history/RecordHistory";
import { OrgScope } from "@/components/shell/org-context";
import { CustomerForm } from "@/features/customers/CustomerForm";
import { LanguageProvider } from "@/lib/i18n/language";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

const swedish = (ui: React.ReactNode) =>
  render(
    <LanguageProvider language="sv">
      <OrgScope orgId="a">{ui}</OrgScope>
    </LanguageProvider>,
  );

describe("customers in Swedish", () => {
  it("has a Swedish form", () => {
    swedish(<CustomerForm />);
    expect(screen.getByRole("button", { name: "Skapa kund" })).toBeInTheDocument();
    expect(screen.getByLabelText("Namn")).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Faktureringsuppgifter" })).toBeInTheDocument();
  });

  it("names the history's fields and codes in Swedish", () => {
    const event = { id: "1", entity_type: "customer", action: "updated", occurred_at: "2026-12-28T10:00:00Z", actor: null, changes: { customer_type: { from: "person", to: "company" } } };
    swedish(<RecordHistory entityType="customer" timeZone={null} data={{ history: { events: [event], people: [] }, names: {} } as never} />);
    screen.getByTestId("history-toggle").click();
    expect(screen.getByTestId("history-change").textContent).toBe("Typ: privatperson → företag");
  });
});
