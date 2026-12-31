import { expect, test, type Page } from "./fixtures";

import { signIn } from "./support";

/**
 * The public landing page as a visitor sees it: who the product is for, what it says in Swedish and English, that the
 * links still lead where they did, and that it can be read and used with a keyboard, on a phone and in both themes.
 * The language is the browser's. LOCKED once the owner has approved it: a wrong expectation is raised, not edited.
 */

// Outdated positioning (the product is for the equine industry) and a compliance claim nobody has verified yet.
const GONE = /any business|small business|other kinds of businesses|alla (små )?företag|sorters företag|what Swedish invoices need|svenska fakturor kräver/i;

const PAGE = {
  "sv-SE": {
    lang: "sv",
    title: "EquineNav — Ett modernt affärssystem för hästbranschen",
    slogan: "En plattform. Hela verksamheten.",
    intro: "Ett modernt affärssystem för hästbranschen. Samla kunder, hästar, journaler, bokningar, försäljning och fakturering på ett ställe.",
    nav: "Sidans delar",
    links: [
      ["Så fungerar det", "how", "Från bokning till faktura"],
      ["Funktioner", "features", "Allt du behöver för din hästverksamhet"],
      ["Din data", "safe", "Din verksamhet. Din data."],
    ],
    signIn: "Logga in",
    openApp: "Öppna appen",
    seeHow: "Se hur det fungerar",
    steps: ["Boka", "Skapa order", "Fakturera"],
    areas: ["Kunder och leverantörer", "Produkter, tjänster och lager", "Planering och bokningar", "Hästar och journaler", "Fakturor och kreditfakturor", "Ditt team"],
    safeguards: ["Separata organisationer", "Roller och behörigheter", "Ta med din data"],
    closing: "Byggt för hästbranschen. Redo att växa med dig.",
    closingText: "EquineNav förenar hästbranschens specifika behov med ett modernt affärssystems möjligheter.",
    example: [/Bokning · Tisdag 10:00–11:00/, /Hästmassage/, /Kalle · Anna Andersson · Exempelstall(?!et)/, /Orderutkast/, /Utkast/, /Faktura/, /Utfärdad/, /Belopp/, /Moms 25 %/, /Att betala/, /Exempel$/],
    money: { price: "850,00 kr", vat: "212,50 kr", total: "1 062,50 kr" },
  },
  "en-US": {
    lang: "en",
    title: "EquineNav — A modern business management platform for the equine industry",
    slogan: "One platform. Your entire business.",
    intro: "A modern business management platform for the equine industry. Bring customers, horses, journals, bookings, sales and invoicing together in one place.",
    nav: "Page sections",
    links: [
      ["How it works", "how", "From booking to invoice"],
      ["Features", "features", "Everything your equine business needs"],
      ["Your data", "safe", "Your business. Your data."],
    ],
    signIn: "Sign in",
    openApp: "Open the app",
    seeHow: "See how it works",
    steps: ["Book", "Create an order", "Invoice"],
    areas: ["Customers and suppliers", "Products, services and inventory", "Scheduling and bookings", "Horses and journals", "Invoices and credit notes", "Your team"],
    safeguards: ["Separate organizations", "Roles and permissions", "Take your data with you"],
    closing: "Built for the equine industry. Ready to grow with you.",
    closingText: "EquineNav combines the specific needs of the equine industry with the capabilities of a modern business management platform.",
    example: [/Booking · Tuesday 10:00–11:00/, /Horse massage/, /Kalle · Anna Andersson · Example Stable(?!s)/, /Draft order/, /Draft/, /Invoice/, /Issued/, /Amount/, /VAT 25 %/, /To pay/, /Example$/],
    money: { price: "SEK 850.00", vat: "SEK 212.50", total: "SEK 1,062.50" },
  },
} as const;

/** Contrast (WCAG) of an element's text against the background actually behind it. */
function contrast(page: Page, selector: string): Promise<number[]> {
  return page.locator(selector).evaluateAll((elements) => {
    const pixel = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    const rgba = (color: string) => {
      pixel.clearRect(0, 0, 1, 1);
      pixel.fillStyle = color;
      pixel.fillRect(0, 0, 1, 1);
      return Array.from(pixel.getImageData(0, 0, 1, 1).data);
    };
    const luminance = (color: number[]) =>
      color.slice(0, 3).reduce((sum, value, i) => {
        const c = value / 255;
        return sum + [0.2126, 0.7152, 0.0722][i] * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
      }, 0);
    const behind = (element: Element | null): number[] => {
      if (!element) return rgba("#fff");
      const color = rgba(getComputedStyle(element).backgroundColor);
      return color[3] === 255 ? color : behind(element.parentElement);
    };
    return elements.map((element) => {
      const [a, b] = [luminance(rgba(getComputedStyle(element).color)), luminance(behind(element))];
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    });
  });
}

for (const [locale, t] of Object.entries(PAGE)) {
  test.describe(`landing page (${t.lang})`, () => {
    test.use({ locale });

    test("says who the product is for, with the approved slogan", async ({ page }) => {
      await page.goto("/");

      await expect(page.locator("html")).toHaveAttribute("lang", t.lang);
      await expect(page).toHaveTitle(t.title);
      await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", t.intro);
      await expect(page.getByRole("banner")).toContainText("EquineNav");
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(t.slogan);
      await expect(page.getByRole("main")).toContainText(t.intro);
      await expect(page.getByRole("heading", { level: 2 })).toHaveText([...t.links.map(([, , heading]) => heading), t.closing]);
      await expect(page.getByRole("main")).toContainText(t.closingText);
      await expect(page.locator("body")).not.toContainText(GONE);
    });

    test("keeps the three steps, the six areas and the data section", async ({ page }) => {
      await page.goto("/");

      await expect(page.locator("#how h3")).toHaveText([...t.steps]);
      await expect(page.locator("#features dt")).toHaveText([...t.areas]);
      await expect(page.locator("#safe h3")).toHaveText([...t.safeguards].map((title) => new RegExp(`^${title}\\.?$`)));
    });

    test("shows one example job as booking, order and invoice, with figures that add up", async ({ page }) => {
      await page.goto("/");
      const example = page.getByTestId("workflow-example");

      await expect(example).toBeVisible();
      for (const text of t.example) await expect(example).toContainText(text);
      const shown = (await example.innerText()).replace(/[   ]/g, " "); // grouping and currency may use no-break spaces
      const count = (value: string) => shown.split(value).length - 1;
      expect(count(t.money.price), "the price on the order and as the invoice amount").toBe(2);
      expect(count(t.money.vat)).toBe(1); // 25 % of 850
      expect(count(t.money.total)).toBe(1); // 850 + 212,50
    });

    test("section links and calls to action lead where they did", async ({ page }) => {
      await page.goto("/");
      const nav = page.getByRole("navigation", { name: t.nav });

      for (const [link, anchor, heading] of t.links) {
        await nav.getByRole("link", { name: link, exact: true }).click();
        await expect(page).toHaveURL(new RegExp(`#${anchor}$`));
        await expect(page.getByRole("heading", { level: 2, name: heading })).toBeInViewport();
      }

      await page.goto("/");
      await page.getByRole("main").getByRole("link", { name: t.seeHow }).click();
      await expect(page).toHaveURL(/#how$/);

      // Signed out, the three calls to action are honest about where they go: the sign-in page.
      await page.goto("/");
      const actions = page.getByRole("link", { name: t.signIn, exact: true });
      await expect(actions).toHaveCount(3);
      for (const action of await actions.all()) await expect(action).toHaveAttribute("href", "/dev-login");
      await actions.first().click();
      await expect(page).toHaveURL(/\/dev-login$/);
    });

    test("a signed-in visitor is offered the app", async ({ page, context }) => {
      await signIn(context, "fredrik@dev.test");
      await page.goto("/?home");

      const actions = page.getByRole("link", { name: t.openApp, exact: true });
      await expect(actions).toHaveCount(3);
      await actions.first().click();
      await expect(page).toHaveURL(/\/organizations$/);
    });

    for (const colorScheme of ["light", "dark"] as const) {
      test(`fits phone, tablet and desktop and is readable in the ${colorScheme} theme`, async ({ page }) => {
        await page.emulateMedia({ colorScheme });
        for (const width of [390, 768, 1280]) {
          await page.setViewportSize({ width, height: 800 });
          await page.goto("/");
          await expect(page.getByRole("heading", { level: 1 })).toBeInViewport();
          expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `sideways scroll at ${width}px`).toBe(0);
        }
        // Buttons, the small status labels, the body copy and the quiet lines all reach WCAG AA for normal text.
        const text = 'header a, main a, main h1, main h2, main h3, main p, main dt, main dd, [data-testid="workflow-example"] span, footer span, footer a';
        for (const ratio of await contrast(page, text)) expect(ratio).toBeGreaterThanOrEqual(4.5);
      });
    }

    test("can be used with the keyboard, with a visible focus", async ({ page }) => {
      await page.goto("/");

      await page.keyboard.press("Tab");
      const first = page.getByRole("navigation", { name: t.nav }).getByRole("link", { name: t.links[0][0], exact: true });
      await expect(first).toBeFocused();
      await expect(first).not.toHaveCSS("outline-style", "none");
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/#how$/);
    });
  });
}

test.describe("other public pages", () => {
  test("no longer describe a general-purpose system", async ({ page }) => {
    await page.goto("/support");
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /equine|hästbranschen/i);
  });
});
