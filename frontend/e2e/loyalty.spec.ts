import { expect, test } from "./fixtures";

import { addLine, bffUrl, createCustomer, createHorse, createInvoiceApi, createItem, createTransaction, createWorld, issueInvoiceApi, lifecycle, signIn, type World } from "./support";

/**
 * The loyalty card as a person meets it: after 6 massages the next one is half price. Bob already has 4 on a paper card,
 * so the third of three bookings is the reward.
 */

let world: World;
test.afterEach(() => world?.cleanup());

test("an owner sets up a card, switches it on for a horse, and the third visit is half price", async ({ page, context }, info) => {
  world = createWorld({ label: "Loyalty" });
  await signIn(context, world.email);
  const massage = await createItem(context, world.orgId, { name: "Massage", price_ex_vat: "300.00" });
  const anna = await createCustomer(context, world.orgId, "Anna Andersson");
  const bob = await createHorse(context, world.orgId, { name: "Bob", owner_customer_id: anna.id });
  const shot = (name: string) => page.screenshot({ path: info.outputPath(`${name}.png`), fullPage: true });

  // The rule, on the service.
  await page.goto(`/o/${world.orgId}/catalog/${massage.id}`);
  await page.getByTestId("open-loyalty").click();
  const rule = page.getByTestId("loyalty-form");
  await rule.getByRole("checkbox").check();
  await rule.locator("input[name=visits]").fill("6");
  await rule.locator("input[name=percent]").fill("50");
  await rule.getByTestId("save-loyalty").click();
  await expect(page.getByTestId("open-loyalty")).toContainText("50 %");
  await page.goto(`/o/${world.orgId}/catalog`);
  await expect(page.getByTestId("item-loyalty")).toContainText("6");
  await expect(page.getByTestId("item-loyalty")).toBeVisible(); // past the loading skeleton
  await shot("1-catalog");

  // The switch and the paper card's number, on the horse.
  await page.goto(`/o/${world.orgId}/horses/${bob.id}`);
  await page.getByTestId("open-loyalty").click();
  await page.getByTestId("loyalty-on").click();
  const starting = page.getByTestId("loyalty-card").locator("input[name=starting]");
  await expect(starting).toBeVisible();
  await starting.fill("4");
  await page.getByTestId("save-starting").click();
  await expect(page.getByTestId("loyalty-progress")).toContainText("4");
  await shot("2-horse");
  // Typed once: the field is gone, and the list shows how far Bob has come.
  await expect(page.getByTestId("loyalty-started")).toContainText("4");
  await expect(starting).toHaveCount(0);
  await page.goto(`/o/${world.orgId}/horses`);
  await expect(page.getByTestId("horse-stamps")).toHaveText("4/6");
  await expect(page.getByTestId("horse-stamps")).toBeVisible(); // past the loading skeleton
  await shot("2b-horses");

  // Three bookings on one order: the third is the reward.
  const tx = await createTransaction(context, world.orgId, { billing_customer_id: anna.id });
  for (const day of ["14", "21", "25"]) {
    await addLine(context, world.orgId, tx.id, { kind: "service", item_id: massage.id, quantity: "1", subject_type: "horse", subject_id: bob.id, performed_at: `2026-12-${day}T12:00:00` });
  }
  await page.goto(`/o/${world.orgId}/transactions/${tx.id}`);
  await expect(page.getByTestId("line-price")).toHaveCount(3);
  await expect(page.getByTestId("line-price").nth(0)).toContainText("300.00");
  await expect(page.getByTestId("line-price").nth(2)).toContainText("150.00");
  await expect(page.getByTestId("discount-steps")).toContainText("50.00%");
  await expect(page.getByTestId("discount-steps")).toBeVisible(); // past the loading skeleton
  await shot("3-order");

  // Completed and invoiced: the step is on the invoice and its PDF downloads.
  await lifecycle(context, world.orgId, tx.id, "complete");
  const made = await context.request.post(bffUrl(world.orgId, "/invoices"), { data: { transaction_ids: [tx.id] } });
  expect(made.status(), await made.text()).toBe(201);
  const invoice = (await made.json()) as { id: string; version: number };
  const issued = await context.request.post(bffUrl(world.orgId, `/invoices/${invoice.id}/issue`), { headers: { "if-match": `"${invoice.version}"` } });
  expect(issued.status(), await issued.text()).toBe(200);
  await page.goto(`/o/${world.orgId}/invoices/${invoice.id}`);
  await expect(page.getByTestId("discount-steps")).toContainText("50.00%");
  await expect(page.getByTestId("discount-steps")).toBeVisible(); // past the loading skeleton
  await shot("4-invoice");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("download-pdf").click()]);
  await download.saveAs(info.outputPath("invoice.pdf"));

  // The same screens in Swedish.
  const organization = await context.request.get(bffUrl(world.orgId, "/organization"));
  const { version } = (await organization.json()) as { version?: number };
  const swedish = await context.request.patch(bffUrl(world.orgId, "/organization"), { data: { default_language: "sv" }, headers: version === undefined ? {} : { "if-match": `"${version}"` } });
  expect(swedish.status(), await swedish.text()).toBe(200);
  await page.goto(`/o/${world.orgId}/transactions/${tx.id}`);
  await expect(page.getByTestId("discount-steps")).toContainText("stämpelkort");
  await expect(page.getByTestId("discount-steps")).toBeVisible(); // past the loading skeleton
  await shot("5-order-sv");
  await page.goto(`/o/${world.orgId}/horses/${bob.id}`);
  await page.getByTestId("open-loyalty").click();
  await expect(page.getByTestId("loyalty-progress")).toContainText("av 6");
  await shot("6-horse-sv");
  await page.goto(`/o/${world.orgId}/catalog`);
  await expect(page.getByTestId("item-loyalty")).toContainText("6 tjänster");
  await expect(page.getByTestId("item-loyalty")).toBeVisible(); // past the loading skeleton
  await shot("7-catalog-sv");
});

test("an overdue customer is warned about on the reward line, and the reward can be held and used again", async ({ page, context }, info) => {
  world = createWorld({ label: "Loyalty overdue" });
  await signIn(context, world.email);
  const massage = await createItem(context, world.orgId, { name: "Massage", price_ex_vat: "300.00" });
  const anna = await createCustomer(context, world.orgId, "Anna Andersson");
  const bob = await createHorse(context, world.orgId, { name: "Bob", owner_customer_id: anna.id });
  const post = async (path: string, data: object) => {
    const response = await context.request.post(bffUrl(world.orgId, path), { data });
    expect(response.ok(), await response.text()).toBe(true);
  };
  await post(`/loyalty/rules/${massage.id}`, { visits: "6", percent: "50" });
  await post(`/loyalty/subjects/horse/${bob.id}`, { enabled: true });
  await post(`/loyalty/subjects/horse/${bob.id}/items/${massage.id}`, { starting: "6" });

  // Anna owes money on an invoice whose date to pay by has passed.
  const old = await createTransaction(context, world.orgId, { billing_customer_id: anna.id });
  await addLine(context, world.orgId, old.id, { kind: "standard", description: "Old visit", unit: "pcs", quantity: "1", unit_price_ex_vat: "100.00", vat_rate: "25" });
  await lifecycle(context, world.orgId, old.id, "complete");
  await issueInvoiceApi(context, world.orgId, await createInvoiceApi(context, world.orgId, [old.id], { invoice_date: "2026-10-01", due_date: "2026-10-02" }));

  const tx = await createTransaction(context, world.orgId, { billing_customer_id: anna.id });
  await addLine(context, world.orgId, tx.id, { kind: "service", item_id: massage.id, quantity: "1", subject_type: "horse", subject_id: bob.id });
  await page.goto(`/o/${world.orgId}/transactions/${tx.id}`);
  const price = page.getByTestId("line-price");
  await expect(price).toContainText("150.00");
  await expect(page.getByTestId("loyalty-warning")).toBeVisible();
  await page.screenshot({ path: info.outputPath("1-warning.png"), fullPage: true });

  await page.getByTestId("loyalty-warning").getByRole("button").click();
  await expect(page.getByTestId("loyalty-held")).toBeVisible();
  await expect(price).toContainText("300.00");
  await page.screenshot({ path: info.outputPath("2-held.png"), fullPage: true });

  await page.getByTestId("loyalty-held").getByRole("button").click();
  await expect(price).toContainText("150.00");
  await expect(page.getByTestId("loyalty-warning")).toBeVisible();
});
