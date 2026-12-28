import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { OrgScope } from "@/components/shell/org-context";
import { ItemForm } from "@/features/catalog/ItemForm";
import { StockBadges } from "@/features/catalog/StockBadges";
import { SupplierForm } from "@/features/suppliers/SupplierForm";
import { LanguageProvider } from "@/lib/i18n/language";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

const swedish = (ui: React.ReactNode) =>
  render(
    <LanguageProvider language="sv">
      <OrgScope orgId="a">{ui}</OrgScope>
    </LanguageProvider>,
  );

describe("the catalog and suppliers in Swedish", () => {
  it("has a Swedish item form and stock words", () => {
    swedish(
      <>
        <ItemForm />
        <StockBadges states={["low_stock"]} />
      </>,
    );
    expect(screen.getByRole("button", { name: "Skapa artikel" })).toBeInTheDocument();
    expect(screen.getByLabelText("Momssats (%)")).toBeInTheDocument();
    expect(screen.getByText("Lågt lager")).toBeInTheDocument();
  });

  it("has a Swedish supplier form", () => {
    swedish(<SupplierForm />);
    expect(screen.getByRole("button", { name: "Skapa leverantör" })).toBeInTheDocument();
  });
});
