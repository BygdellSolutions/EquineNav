import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { OrgScope } from "@/components/shell/org-context";
import { HorseForm } from "@/features/horses/HorseForm";
import { JournalTable } from "@/features/journal/JournalTable";
import { pdfFailureText } from "@/features/invoices/DownloadPdf";
import { LanguageProvider } from "@/lib/i18n/language";
import { dueState } from "@/lib/status";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

const swedish = (ui: React.ReactNode) =>
  render(
    <LanguageProvider language="sv">
      <OrgScope orgId="a">{ui}</OrgScope>
    </LanguageProvider>,
  );

describe("horses and the journal in Swedish", () => {
  it("has a Swedish horse form", () => {
    swedish(<HorseForm />);
    expect(screen.getByRole("button", { name: "Skapa häst" })).toBeInTheDocument();
    expect(screen.getByLabelText("Födelseår")).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Valack" })).toBeInTheDocument();
  });

  it("has Swedish journal headings and due words", () => {
    swedish(<JournalTable orgId="a" horseId="h" entries={[]} timeZone={null} />);
    expect(screen.getByRole("columnheader", { name: "Markeringar" })).toBeInTheDocument();
    expect(dueState("2026-01-01", "2026-01-02", "sv").label).toBe("Försenad");
    expect(pdfFailureText({ kind: "not_found" } as never, "entry", "sv").text).toBe("Anteckningen finns inte längre, eller så har du inte tillgång.");
  });
});
