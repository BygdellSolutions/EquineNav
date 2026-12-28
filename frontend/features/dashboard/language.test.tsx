import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { AttentionStrip } from "@/features/dashboard/AttentionStrip";
import { TodayList } from "@/features/dashboard/TodayList";
import { LanguageProvider } from "@/lib/i18n/language";

describe("the dashboard in Swedish", () => {
  it("says in Swedish that nothing waits and nothing is booked", () => {
    render(
      <LanguageProvider language="sv">
        <AttentionStrip items={[]} />
        <TodayList orgId="a" appointments={[]} zone={null} />
      </LanguageProvider>,
    );
    expect(screen.getByText("Allt klart: inget är försenat eller väntar på dig.")).toBeInTheDocument();
    expect(screen.getByText("Inget är bokat i dag.")).toBeInTheDocument();
  });
});
