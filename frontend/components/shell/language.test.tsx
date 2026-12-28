import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { MobileTabs } from "@/components/shell/MobileTabs";
import { OrgMenu } from "@/components/shell/OrgMenu";
import { LanguageProvider } from "@/lib/i18n/language";

vi.mock("next/navigation", () => ({ usePathname: () => "/o/a" }));

const items = [{ label: "Kunder", path: "/customers", enabled: true }];

describe("the frame in Swedish", () => {
  it("is Swedish under a Swedish organization and English without one", () => {
    render(
      <LanguageProvider language="sv">
        <MobileTabs orgId="a" items={items} />
        <OrgMenu organizations={[{ id: "a", name: "Stall AB", role: "owner" }]} currentId="a" />
      </LanguageProvider>,
    );
    expect(screen.getByRole("button", { name: "Mer" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Byt organisation" })).toBeInTheDocument();

    render(<OrgMenu organizations={[]} currentId="b" />);
    expect(screen.getByRole("button", { name: "Switch organization" })).toBeInTheDocument();
  });
});
