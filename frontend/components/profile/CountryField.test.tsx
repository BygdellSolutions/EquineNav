import { describe, expect, it } from "vitest";

import { matchingCountries } from "./CountryField";

describe("matchingCountries", () => {
  it("puts the exact code first and finds by name", () => {
    expect(matchingCountries("se")[0]).toEqual({ id: "SE", label: "SE - Sweden" });
    expect(matchingCountries("swed")).toEqual([{ id: "SE", label: "SE - Sweden" }]);
    expect(matchingCountries("zzz")).toEqual([]);
    expect(matchingCountries("")).toHaveLength(250);
  });
});
