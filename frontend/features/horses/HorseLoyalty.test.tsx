import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { OrgScope } from "@/components/shell/org-context";
import { HorseLoyalty } from "@/features/horses/HorseLoyalty";
import type { ApiResult } from "@/lib/api/errors";
import type { LoyaltyStatus } from "@/lib/api/types";
import type { PercentString } from "@/lib/decimal";

const router = { push: vi.fn(), refresh: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/lib/api/client", () => ({ apiFetch: vi.fn() }));
import { apiFetch } from "@/lib/api/client";

const ORG = "00000000-0000-4000-8000-0000000000a1";
const HORSE = "33333333-3333-4333-8333-333333333333";
const ITEM = "22222222-2222-4222-8222-222222222222";
const mocked = vi.mocked(apiFetch);
const ok = <T,>(data: T): ApiResult<T> => ({ ok: true, status: 200, data });

const card = { item_id: ITEM, item_name: "Massage", visits: 6, percent: "50.00" as PercentString, starting: 0, starting_saved: false, stamps: 4, reward_waiting: false };
const on: LoyaltyStatus = { enabled: true, cards: [card] };
const off: LoyaltyStatus = { enabled: false, cards: [{ ...card, stamps: 0 }] };

const mount = (status: LoyaltyStatus, canManage = true) =>
  render(
    <OrgScope orgId={ORG}>
      <HorseLoyalty horseId={HORSE} status={status} canManage={canManage} />
    </OrgScope>,
  );

beforeEach(() => {
  mocked.mockReset();
  mocked.mockResolvedValue(ok(on));
  router.refresh.mockReset();
});

describe("the loyalty card of a horse", () => {
  it("is switched on", async () => {
    mount(off);
    await userEvent.click(screen.getByRole("button", { name: "Switch on for this horse" }));
    expect(mocked).toHaveBeenCalledWith(ORG, `/loyalty/subjects/horse/${HORSE}`, { method: "POST", body: { enabled: true } });
    expect(router.refresh).toHaveBeenCalled();
  });

  it("is switched off only after saying yes to losing the stamps", async () => {
    mount(on);
    await userEvent.click(screen.getByRole("button", { name: "Switch off" }));
    expect(mocked).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Yes, switch off" }));
    expect(mocked).toHaveBeenCalledWith(ORG, `/loyalty/subjects/horse/${HORSE}`, { method: "POST", body: { enabled: false } });
  });

  it("shows how far each service's card has come and takes a starting number", async () => {
    mount(on);
    expect(screen.getByTestId("loyalty-card")).toHaveTextContent("Massage");
    expect(screen.getByTestId("loyalty-progress")).toHaveTextContent("4 of 6");
    const starting = screen.getByLabelText("Services already done (from a paper card)");
    await userEvent.clear(starting);
    await userEvent.type(starting, "3");
    await userEvent.click(screen.getByRole("button", { name: "Save number" }));
    expect(mocked).toHaveBeenCalledWith(ORG, `/loyalty/subjects/horse/${HORSE}/items/${ITEM}`, { method: "POST", body: { starting: "3" } });
  });

  it("shows the saved paper card number as text: it is typed once", () => {
    mount({ enabled: true, cards: [{ ...card, starting: 4, starting_saved: true }] });
    expect(screen.getByTestId("loyalty-started")).toHaveTextContent("From the paper card: 4");
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByRole("button", { name: "Save number" })).toBeNull();
  });

  it("says when the next service is rewarded", () => {
    mount({ enabled: true, cards: [{ ...card, stamps: 6, reward_waiting: true }] });
    expect(screen.getByTestId("loyalty-progress")).toHaveTextContent("Next service: 50 % off");
  });

  it("is only read by someone who may not manage it", () => {
    mount(on, false);
    expect(screen.getByTestId("loyalty-progress")).toHaveTextContent("4 of 6");
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("says where to set one up when no service has a card", () => {
    mount({ enabled: false, cards: [] });
    expect(screen.getByTestId("horse-loyalty")).toHaveTextContent("No service has a loyalty card yet. Set one up on the service in the catalog.");
    expect(screen.queryByRole("button")).toBeNull();
  });
});
