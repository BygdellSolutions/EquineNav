import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { OrgScope } from "@/components/shell/org-context";
import { ItemDialogs } from "@/features/catalog/ItemDialogs";
import { LoyaltyBadge, LoyaltyPanel } from "@/features/catalog/LoyaltyPanel";
import type { ApiResult } from "@/lib/api/errors";
import type { LoyaltyRule, Stock } from "@/lib/api/types";
import type { PercentString } from "@/lib/decimal";

const router = { push: vi.fn(), refresh: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/lib/api/client", () => ({ apiFetch: vi.fn() }));
import { apiFetch } from "@/lib/api/client";

const ORG = "00000000-0000-4000-8000-0000000000a1";
const ITEM = "22222222-2222-4222-8222-222222222222";
const mocked = vi.mocked(apiFetch);
const RULE: LoyaltyRule = { item_id: ITEM, visits: 6, percent: "50.00" as PercentString };
const ok = <T,>(data: T): ApiResult<T> => ({ ok: true, status: 200, data });

const mount = (node: React.ReactNode) => render(<OrgScope orgId={ORG}>{node}</OrgScope>);

beforeEach(() => {
  mocked.mockReset();
  mocked.mockResolvedValue(ok(RULE));
  router.refresh.mockReset();
});

describe("the loyalty card of a service", () => {
  it("is switched on with a number of visits and a discount, sent as typed", async () => {
    mount(<LoyaltyPanel itemId={ITEM} rule={null} canManage />);
    await userEvent.click(screen.getByRole("checkbox"));
    await userEvent.type(screen.getByLabelText("Services needed for the discount"), "6");
    await userEvent.type(screen.getByLabelText("Discount (%)"), "12,5");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(mocked).toHaveBeenCalledWith(ORG, `/loyalty/rules/${ITEM}`, { method: "POST", body: { visits: "6", percent: "12,5" } });
    expect(router.refresh).toHaveBeenCalled();
  });

  it("spells out which service is discounted, following what is typed", async () => {
    mount(<LoyaltyPanel itemId={ITEM} rule={null} canManage />);
    await userEvent.click(screen.getByRole("checkbox"));
    expect(screen.queryByTestId("loyalty-example")).toBeNull();
    await userEvent.type(screen.getByLabelText("Services needed for the discount"), "6");
    await userEvent.type(screen.getByLabelText("Discount (%)"), "12,5");
    expect(screen.getByTestId("loyalty-example")).toHaveTextContent("Services 1–6 count. Service 7 gets 12,5 % off, then the card starts over.");
    await userEvent.clear(screen.getByLabelText("Services needed for the discount"));
    await userEvent.type(screen.getByLabelText("Services needed for the discount"), "1");
    expect(screen.getByTestId("loyalty-example")).toHaveTextContent("Service 1 counts. Service 2 gets 12,5 % off");
    await userEvent.type(screen.getByLabelText("Services needed for the discount"), ".5");
    expect(screen.queryByTestId("loyalty-example")).toBeNull();
  });

  it("is switched off by removing the rule", async () => {
    mount(<LoyaltyPanel itemId={ITEM} rule={RULE} canManage />);
    expect(screen.getByLabelText("Services needed for the discount")).toHaveValue("6");
    expect(screen.getByLabelText("Discount (%)")).toHaveValue("50");
    await userEvent.click(screen.getByRole("checkbox"));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(mocked).toHaveBeenCalledWith(ORG, `/loyalty/rules/${ITEM}`, { method: "DELETE" });
  });

  it("is only read by someone who may not manage it", () => {
    mount(<LoyaltyPanel itemId={ITEM} rule={RULE} canManage={false} />);
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.getByTestId("loyalty-rule")).toHaveTextContent("6 services, then 50 %");
  });

  it("shows as a badge, or No without one", () => {
    mount(
      <>
        <LoyaltyBadge rule={RULE} />
        <LoyaltyBadge rule={null} />
      </>,
    );
    expect(screen.getByText("6 services, then 50 %")).toHaveClass("tone-success");
    expect(screen.getByText("No")).toBeInTheDocument();
  });

  it("has a window on a service and none on a product", () => {
    const dialogs = (loyalty: LoyaltyRule | null | undefined) => (
      <ItemDialogs
        itemId={ITEM}
        tracksStock={false}
        stock={{ on_hand: "0", movements: [] } as unknown as Stock}
        figures={null}
        backorders={[]}
        incoming={[]}
        discounts={[]}
        loyalty={loyalty}
        canWriteRecords
        canManageDiscounts
        timeZone={null}
      />
    );
    const service = mount(dialogs(RULE));
    expect(screen.getByTestId("open-loyalty")).toHaveTextContent("Loyalty card (6 services, then 50 %)");
    service.unmount();
    mount(dialogs(undefined)); // a product has no loyalty card at all
    expect(screen.queryByTestId("open-loyalty")).toBeNull();
  });
});
