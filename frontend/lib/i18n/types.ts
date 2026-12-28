/** The languages of the app. A dictionary is `{ en, sv }` with `const sv: typeof en`, so a missing sentence fails the type check. */
export type Language = "sv" | "en";
