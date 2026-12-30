import { expect, test } from "./app";
import { card, cardLink, cardNames, column, cutOff, day, drag, message, row } from "./tools";

test("large amounts and late dates in another year fit, and are easy to read", async ({ page, backend }) => {
  const late = { stage: "Negotiation", value_cents: 999_999_999, close_date: day(-400) };
  await backend.api("POST", "/deals", { name: "Late and large", ...late });
  await page.goto("/pipeline");
  const total = column(page, "Negotiation").getByText("$10,127,799.99", { exact: true });
  await expect(total).toHaveCSS("background-color", "rgb(13, 111, 144)"); // the darker shade, under small white text
  expect(await cutOff(total)).toEqual([]);

  // No date is broken over two lines, and nothing touches what is beside it
  const details = page.getByTestId("Card details");
  await expect(details.filter({ hasText: "Late" }).first()).toBeVisible();
  const problems = await details.evaluateAll((all) =>
    all
      .filter((line) => {
        const parts = [...line.children].map((part) => part.getBoundingClientRect());
        return parts.some((part, index) => {
          const next = parts[index + 1];
          const isTouching = next && Math.abs(next.y - part.y) < 5 && next.left - part.right < 4;
          return part.height > 22 || isTouching || part.right > line.getBoundingClientRect().right + 1;
        });
      })
      .map((line) => line.textContent),
  );
  expect(problems).toEqual([]);
});

test("drag a card to another column with the mouse", async ({ page, backend }) => {
  await page.goto("/pipeline");
  await expect(page.getByTestId("Open value")).toHaveText("$422,600");
  await expect(page.getByTestId("Expected revenue")).toHaveText("$194,360");
  await expect(column(page, "New")).toContainText("7 deals$8,490 expected");

  // Saving is held back, to see that the figures don't wait for it
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/move", async (route) => {
    await held;
    await route.continue();
  });

  await drag(page, "Office fit-out", card(page, "Kitchen equipment"));
  await expect
    .poll(() => cardNames(page, "Proposal"))
    .toEqual([
      "Support contract",
      "Office fit-out",
      "Kitchen equipment",
      "Cold storage unit",
      "Packaging redesign",
      "Outdoor play area",
    ]);
  await expect(column(page, "New")).toContainText("6 deals$7,250 expected");
  await expect(column(page, "Proposal")).toContainText("$133,500");
  await expect(column(page, "Proposal")).toContainText("6 deals$68,100 expected");
  await expect(card(page, "Office fit-out")).toContainText("50%");
  await expect(page.getByTestId("Open value")).toHaveText("$422,600");
  await expect(page.getByTestId("Expected revenue")).toHaveText("$199,320");
  const saved = page.waitForResponse("**/move");
  release();
  expect((await saved).status()).toBe(200);

  for (const again of [
    () => page.reload(),
    async () => {
      await backend.restart();
      await page.reload();
    },
  ]) {
    await again();
    await expect
      .poll(async () => (await cardNames(page, "Proposal")).slice(0, 3))
      .toEqual(["Support contract", "Office fit-out", "Kitchen equipment"]);
    await expect(page.getByTestId("Expected revenue")).toHaveText("$199,320");
  }

  await page.getByRole("link", { name: "Deals", exact: true }).click();
  await expect(row(page, "Office fit-out")).toContainText("Proposal");
  await expect(row(page, "Office fit-out")).toContainText("50%");
});

test("drag a card within its column, and win one", async ({ page }) => {
  await page.goto("/pipeline");
  await drag(page, "Bottling line parts", card(page, "Multi-site rollout"));
  await expect
    .poll(() => cardNames(page, "Negotiation"))
    .toEqual(["Bottling line parts", "Multi-site rollout", "Solar panels", "Print management"]);
  await expect(page.getByTestId("Expected revenue")).toHaveText("$194,360");
  await expect(card(page, "Print management")).toContainText("Late");
  await drag(page, "Print management", card(page, "Delivery van lease"));
  await expect.poll(async () => (await cardNames(page, "Won"))[0]).toBe("Print management");
  await expect(card(page, "Print management")).not.toContainText("Late");
  await expect(card(page, "Print management")).toContainText("100%");
  await expect(page.getByTestId("Open value")).toHaveText("$406,700");
  await page.waitForLoadState("networkidle");
  await page.reload();
  await expect
    .poll(() => cardNames(page, "Negotiation"))
    .toEqual(["Bottling line parts", "Multi-site rollout", "Solar panels"]);
});

test("move a card with the keyboard", async ({ page }) => {
  await page.goto("/pipeline");
  await cardLink(page, "Warehouse shelving").focus();
  await page.keyboard.press("Space");
  await page.waitForTimeout(100);
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(300);
  await page.keyboard.press("ArrowDown");
  await page.waitForTimeout(300);
  await page.keyboard.press("Space");
  await expect.poll(() => cardNames(page, "Qualified")).toContain("Warehouse shelving");
  await expect(cardLink(page, "Warehouse shelving")).toBeFocused();
  const order = await cardNames(page, "Qualified");
  expect(order[0]).toBe("Security upgrade");
  await page.waitForLoadState("networkidle");
  await page.reload();
  await expect.poll(() => cardNames(page, "Qualified")).toEqual(order);
});

test("add a deal in a column", async ({ page }) => {
  await page.goto("/pipeline");
  await page.getByRole("button", { name: "Add deal to Proposal" }).click();
  await expect(page.getByLabel("Stage")).toHaveValue("Proposal");
  await expect(page.getByLabel("Probability")).toHaveValue("50");
  await page.getByLabel("Name").fill("Straight to proposal");
  await page.getByRole("dialog").getByRole("button", { name: "Add deal" }).click();
  await message(page, "Straight to proposal added");
  await expect.poll(async () => (await cardNames(page, "Proposal"))[0]).toBe("Straight to proposal");
  await expect(card(page, "Straight to proposal")).toContainText("No value");
});

test("open a deal by clicking its card, or with Enter", async ({ page }) => {
  await page.goto("/pipeline");
  await card(page, "Solar panels").click({ position: { x: 20, y: 20 } });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Solar panels");
  await page.goBack();
  await card(page, "Solar panels").getByRole("link").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Solar panels");
  await page.goBack();
  await cardLink(page, "Booking system").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Booking system");
});
