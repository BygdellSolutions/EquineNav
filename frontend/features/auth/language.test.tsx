import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { LoginForm } from "@/features/auth/LoginForm";
import { InvitationHistory } from "@/features/members/InvitationHistory";
import { failureMessage } from "@/features/members/messages";
import { describeBrowser } from "@/lib/auth/own-sessions";
import { LanguageProvider } from "@/lib/i18n/language";
import { MEMBERS } from "@/lib/i18n/members";

vi.mock("@/features/auth/use-pre-auth", () => ({ usePreAuth: () => ({ ready: true, failed: false, current: () => null, refresh: vi.fn() }) }));

const swedish = (node: React.ReactNode) => render(<LanguageProvider language="sv">{node}</LanguageProvider>);

describe("sign-in and members in Swedish", () => {
  it("shows the sign-in form and its notice", () => {
    swedish(<LoginForm next="/" notice="signed-out" />);
    expect(screen.getByTestId("login-notice")).toHaveTextContent("Du har loggats ut.");
    expect(screen.getByTestId("login-submit")).toHaveTextContent("Logga in");
    expect(screen.getByLabelText("Lösenord")).toBeInTheDocument();
  });

  it("ignores a notice that is not one of ours", () => {
    swedish(<LoginForm next="/" notice="constructor" />);
    expect(screen.queryByTestId("login-notice")).toBeNull();
  });

  it("names roles and outcomes", () => {
    const invitation = { id: "1", email: "a@example.com", role: "accountant", state: "revoked", created_at: "2026-10-01T10:00:00Z", invited_by_name: "Anna", revoked_at: null };
    swedish(<InvitationHistory invitations={[invitation as never]} timeZone="UTC" />);
    expect(screen.getByTestId("invitation-history-row")).toHaveTextContent("Ekonom");
    expect(screen.getByTestId("invitation-outcome")).toHaveTextContent("Återkallad");
  });

  it("words failures and browsers", () => {
    expect(failureMessage({ kind: "conflict", status: 409, message: "", code: "last_owner", problems: [], transactionIds: [] }, MEMBERS.sv.failures)).toContain("minst en ägare");
    expect(describeBrowser("Mozilla/5.0 (Windows NT 10.0) Chrome/120", "sv")).toBe("Chrome på Windows");
  });
});
