import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { HorseStamps } from "@/features/horses/HorseStamps";
import type { PercentString } from "@/lib/decimal";

const card = { item_id: "a", item_name: "Massage", visits: 6, percent: "50.00" as PercentString, starting: 4, starting_saved: true, stamps: 4, reward_waiting: false };

const text = (node: React.ReactNode) => render(<>{node}</>).container.textContent;

describe("the loyalty card in the horse list", () => {
  it("is blank for a horse that is not switched on", () => {
    expect(text(<HorseStamps cards={undefined} language="en" />)).toBe("");
    expect(text(<HorseStamps cards={[]} language="en" />)).toBe("");
  });

  it("is the count alone when there is one card", () => {
    expect(text(<HorseStamps cards={[card]} language="en" />)).toBe("4/6");
  });

  it("names the service when there are several, and marks a waiting reward", () => {
    const { getByText } = render(<HorseStamps cards={[card, { ...card, item_id: "b", item_name: "Shoeing", stamps: 6, reward_waiting: true }]} language="en" />);
    expect(getByText("Massage 4/6")).toBeInTheDocument();
    expect(getByText("Shoeing 6/6")).toHaveClass("tone-success");
    expect(getByText("Shoeing 6/6")).toHaveAttribute("title", "Next service: 50 % off");
  });
});
