import { readdirSync, readFileSync } from "node:fs";

import { NextRequest, NextResponse } from "next/server";
import { expect, test } from "vitest";

import { bffSwedish } from "@/lib/i18n/bff";
import { currentLanguage, instrument } from "@/lib/observability";

const sources = ["app/api", "lib"].flatMap((folder) =>
  readdirSync(folder, { recursive: true, encoding: "utf-8" })
    .filter((file) => file.endsWith(".ts") && !file.endsWith(".test.ts"))
    .map((file) => readFileSync(`${folder}/${file}`, "utf-8")),
);

test("every sentence the web server writes has Swedish", () => {
  const written = sources.flatMap((source) => [...source.matchAll(/(?:problem\(\d{3}, "[a-z_]+", |detail: )"([^"]+)"/g)].map((match) => match[1]));
  expect(written.length).toBeGreaterThan(30);
  expect(written.filter((detail) => (bffSwedish({ detail }) as { detail: string }).detail === detail)).toEqual([]);
});

test("a Swedish browser gets the sentence in Swedish, with status and cookies kept", async () => {
  const route = instrument(async function route() {
    const response = NextResponse.json({ detail: { code: "throttled", message: "Too many attempts. Try again later." } }, { status: 429 });
    response.cookies.set("kept", currentLanguage());
    return response;
  });
  const ask = (language: string) => route(new NextRequest("http://localhost/api/x", { headers: { "accept-language": language } }));

  const swedish = await ask("sv-SE,sv;q=0.9");
  expect(await swedish.json()).toEqual({ detail: { code: "throttled", message: "För många försök. Försök igen senare." } });
  expect(swedish.status).toBe(429);
  expect(swedish.headers.get("set-cookie")).toContain("kept=sv");
  expect((await (await ask("en-US")).json()).detail.message).toBe("Too many attempts. Try again later.");
});
