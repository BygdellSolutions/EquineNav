import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { FieldValue } from "@/components/custom-fields/FieldValue";
import { Calendar } from "@/features/calendar/Calendar";
import { titleOf, weekLabel } from "@/lib/calendar";
import { LanguageProvider } from "@/lib/i18n/language";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

describe("booking in Swedish", () => {
  it("names the days, months and weeks", () => {
    expect(titleOf("day", "2026-10-19", "sv")).toBe("Mån 19 oktober 2026");
    expect(titleOf("month", "2026-10-16", "sv")).toBe("Oktober 2026");
    expect(titleOf("week", "2026-10-29", "sv")).toBe("26 okt – 1 nov 2026");
    expect(weekLabel("month", "2026-10-15", "sv")).toBe("Veckor 40–44");
  });

  it("shows the calendar's own words", () => {
    render(<Calendar orgId="o" view="month" day="2026-10-19" today="2026-10-19" who={null} people={[]} appointments={[]} zone="Europe/Stockholm" canWrite language="sv" />);
    expect(screen.getByTestId("new-appointment")).toHaveTextContent("Ny bokning");
    expect(screen.getByTestId("view-week")).toHaveTextContent("Vecka");
    expect(screen.getByTestId("calendar-today")).toHaveTextContent("I dag");
  });

  it("says when a custom field has no value", () => {
    render(
      <LanguageProvider language="sv">
        <FieldValue shown={{ kind: "unset" }} />
      </LanguageProvider>,
    );
    expect(screen.getByText("Inte angivet")).toBeInTheDocument();
  });
});
