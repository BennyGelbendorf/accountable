import { expect, test } from "./app";
import { card, cardNames, column, drag } from "./tools";

test.describe(() => {
  test.use({ allowedErrors: [/500/] });
  test("a card goes back when saving fails", async ({ page }) => {
    await page.goto("/pipeline");
    await expect(card(page, "Office fit-out")).toBeVisible();
    const before = [await cardNames(page, "New"), await cardNames(page, "Proposal")];
    await page.route("**/move", async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 500));
      await route.fulfill({ status: 500, body: "" });
    });
    await drag(page, "Office fit-out", card(page, "Kitchen equipment"));
    await expect(page.getByTestId("Expected revenue")).toHaveText("$199,320");
    await expect(page.getByText(/The deal wasn't moved/).first()).toBeVisible();
    await expect(page.getByTestId("Expected revenue")).toHaveText("$194,360");
    await expect(column(page, "New")).toContainText("7 deals$8,490 expected");
    expect([await cardNames(page, "New"), await cardNames(page, "Proposal")]).toEqual(before);
  });
});

test("two quick drags both stay", async ({ page }) => {
  await page.goto("/pipeline");
  // The first is slow to save, so the second is dropped before it finishes
  let first = true;
  await page.route("**/move", async (route) => {
    if (first) {
      first = false;
      await new Promise((resolve) => setTimeout(resolve, 1500));
    }
    await route.continue();
  });
  let saved = 0;
  page.on("response", (response) => {
    if (response.url().endsWith("/move") && response.ok()) saved++;
  });
  await drag(page, "Office fit-out", card(page, "Kitchen equipment"));
  await drag(page, "Solar panels", card(page, "Support contract"));
  const expected = ["Solar panels", "Support contract", "Office fit-out", "Kitchen equipment"];
  await expect.poll(async () => (await cardNames(page, "Proposal")).slice(0, 4)).toEqual(expected);
  expect(saved).toBe(0);
  await expect.poll(() => saved).toBe(2);
  await page.waitForLoadState("networkidle");
  expect((await cardNames(page, "Proposal")).slice(0, 4)).toEqual(expected);
  await page.reload();
  await expect.poll(async () => (await cardNames(page, "Proposal")).slice(0, 4)).toEqual(expected);
});
