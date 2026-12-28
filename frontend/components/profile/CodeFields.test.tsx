import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { CURRENCIES, matchingCountries, matchingCurrencies } from "./CodeFields";

describe("matchingCountries", () => {
  it("puts the exact code first and finds by name", () => {
    expect(matchingCountries("se")[0]).toEqual({ id: "SE", label: "SE - Sweden" });
    expect(matchingCountries("swed")).toEqual([{ id: "SE", label: "SE - Sweden" }]);
    expect(matchingCountries("zzz")).toEqual([]);
    expect(matchingCountries("")).toHaveLength(250);
  });
});

describe("matchingCurrencies", () => {
  it("finds by code and by name", () => {
    expect(matchingCurrencies("sek")[0]).toEqual({ id: "SEK", label: "SEK - Swedish Krona" });
    expect(matchingCurrencies("swedish")).toEqual([{ id: "SEK", label: "SEK - Swedish Krona" }]);
  });

  it("offers exactly the codes the backend accepts", () => {
    const backend = readFileSync("../backend/app/schemas/profile.py", "utf-8").split('ISO_CURRENCIES = frozenset("""')[1].split('"""')[0];
    expect(CURRENCIES).toEqual(backend.trim().split(/\s+/));
  });
});
