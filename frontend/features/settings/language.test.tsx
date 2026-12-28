import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { matchingCountries, matchingCurrencies } from "@/components/profile/CodeFields";
import { OrgScope } from "@/components/shell/org-context";
import { SellerFields, sellerState } from "@/features/settings/SellerFields";
import type { Organization } from "@/lib/api/types";
import { LanguageProvider } from "@/lib/i18n/language";
import { SETTINGS } from "@/lib/i18n/settings";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

const organization = { payment_terms_days: null, approved_for_f_tax: null, document_language: null, reminder_fee: "0.00", reminder_days: 30 } as Organization;

describe("the settings in Swedish", () => {
  it("has Swedish labels", () => {
    render(
      <LanguageProvider language="sv">
        <OrgScope orgId="a">
          <SellerFields state={sellerState(organization)} onChange={() => {}} errors={{}} />
        </OrgScope>
      </LanguageProvider>,
    );
    expect(screen.getByLabelText("Dokumentspråk")).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Betalningspåminnelser" })).toBeInTheDocument();
    expect(SETTINGS.sv.save).toBe("Spara inställningar");
  });

  it("names countries and currencies in Swedish", () => {
    expect(matchingCountries("se", "sv")[0]).toEqual({ id: "SE", label: "SE - Sverige" });
    expect(matchingCurrencies("sek", "sv")[0]).toEqual({ id: "SEK", label: "SEK - svensk krona" });
  });
});
