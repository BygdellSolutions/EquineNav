/** The languages of the app. A dictionary is `{ en, sv }` with `const sv: typeof en`, so a missing sentence fails the type check. */
export type Language = "sv" | "en";

/** Swedish when the browser's first choice is Swedish, else English (the backend decides the same way). */
export function preferredLanguage(acceptLanguage: string | null | undefined): Language {
  return (acceptLanguage ?? "").trim().toLowerCase().startsWith("sv") ? "sv" : "en";
}
