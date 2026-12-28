import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { OrgScope } from "@/components/shell/org-context";
import { AppointmentForm } from "@/features/calendar/AppointmentForm";
import type { Appointment } from "@/lib/api/types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/lib/api/client", () => ({ apiFetch: vi.fn() }));
import { apiFetch } from "@/lib/api/client";

const appointment: Appointment = {
  id: "00000000-0000-4000-8000-000000000001",
  number: 1,
  version: 1,
  title: "Stable day",
  starts_at: "2030-10-21T07:00:00Z",
  ends_at: "2030-10-21T08:00:00Z",
  status: "scheduled",
  location: null,
  notes: null,
  practitioner_user_id: "p",
  practitioner_name: "Anna",
  customer_id: "c",
  customer_name: "Umeå HK",
  subjects: [],
  items: [{ item_id: "i", name: "Massage" }],
  order_id: null,
  order_number: null,
  order_status: null,
} as unknown as Appointment;

const form = (record: Appointment) => (
  <OrgScope orgId="o">
    <AppointmentForm appointment={record} zone="UTC" people={[]} today="2030-10-21" prefill={{ day: "2030-10-21", start: null, who: null }} />
  </OrgScope>
);

describe("the page being redrawn after a save", () => {
  it("keeps the message about what was done, and takes over a change made elsewhere", async () => {
    const made = { ...appointment, version: 2, order_id: "t", order_number: 1001, order_status: "draft" } as unknown as Appointment;
    vi.mocked(apiFetch).mockResolvedValue({ ok: true, status: 200, data: made });
    const view = render(form(appointment));

    await userEvent.click(screen.getByTestId("create-order"));
    view.rerender(form(made)); // what router.refresh() brings back
    expect(screen.getByTestId("order-notice")).toHaveTextContent("Draft order 1001 made.");

    view.rerender(form({ ...made, version: 3, title: "Changed elsewhere" }));
    expect(screen.getByLabelText("Title")).toHaveValue("Changed elsewhere");
    expect(screen.queryByTestId("order-notice")).toBeNull();
  });
});
