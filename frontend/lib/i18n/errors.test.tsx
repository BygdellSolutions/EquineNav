import { render } from "@testing-library/react";
import { expect, test } from "vitest";

import { networkError, normalizeError } from "@/lib/api/errors";
import { DocumentLanguage } from "@/lib/i18n/language";

test("the frontend's own error sentences follow the organization's language, and go back afterwards", () => {
  document.documentElement.lang = "en";
  const { unmount } = render(<DocumentLanguage language="sv" />);
  expect(document.documentElement.lang).toBe("sv");
  expect(networkError().message).toBe("Det gick inte att nå servern. Kontrollera anslutningen och försök igen.");
  expect(normalizeError(500, null).message).toBe("Servern kunde inte utföra begäran. Försök igen.");
  expect(normalizeError(404, { detail: "Hittades inte" }).message).toBe("Hittades inte");
  unmount();
  expect(networkError().message).toBe("Could not reach the server. Check your connection and try again.");
});
