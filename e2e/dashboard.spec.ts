import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { message } from "./tools";

const section = (page: Page, name: string) => page.getByRole("region", { name, exact: true });

/** The tooltip for this month: the last point or bar of a chart. */
async function lastTip(page: Page, chart: string) {
  const box = (await section(page, chart).locator(".recharts-surface").first().boundingBox())!;
  const plot = (await section(page, chart).locator(".recharts-cartesian-grid").first().boundingBox())!;
  await page.mouse.move(box.x + 100, box.y + 100);
  await page.mouse.move(plot.x + plot.width - 8, plot.y + plot.height / 2, { steps: 3 });
  return section(page, chart).locator(".recharts-tooltip-wrapper");
}

test("winning a deal changes every figure by the right amount", async ({ page }) => {
  const thisMonth = new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("$422,600");
  await expect(section(page, "Expected revenue")).toContainText("$194,360");
  await expect(section(page, "Won this month")).toContainText("$41,900$12,000 more than last month");
  await expect(await lastTip(page, "Revenue won")).toContainText(`${thisMonth}: $41,900 won`);
  await expect(await lastTip(page, "Deals won")).toContainText(`${thisMonth}: 2 deals won`);
  const funnel = section(page, "Sales funnel, last 12 months").getByRole("listitem");
  await expect(funnel).toHaveText([
    "New $1,003,400",
    "Qualified $914,500",
    "Proposal $764,900",
    "Negotiation $545,700",
    "Won $356,000",
  ]);
  await funnel.nth(3).hover();
  await expect(page.getByRole("tooltip")).toHaveText("$545,700 reached Negotiation");
  await section(page, "Open pipeline by stage")
    .getByRole("link", { name: /Proposal/ })
    .hover();
  await page.mouse.move(700, 180, { steps: 3 }); // a hand never moves in one jump
  await expect(page.getByRole("tooltip").filter({ hasText: "Proposal:" })).toHaveText(
    "Proposal: $121,100 in 5 deals, $61,900 expected",
  );

  await page.getByRole("navigation").getByRole("link", { name: "Deals" }).click();
  await page.getByRole("button", { name: "Edit Support contract" }).click(); // $36,000 at Proposal, 50%
  await page.getByLabel("Stage").selectOption("Won");
  await page.getByRole("button", { name: "Save changes" }).click();
  await message(page, "Support contract saved");
  await page.getByRole("navigation").getByRole("link", { name: "Dashboard" }).click();

  await expect(page.getByRole("heading", { level: 1 })).toContainText("$386,600");
  await expect(section(page, "Expected revenue")).toContainText("$176,360");
  await expect(section(page, "Won this month")).toContainText("$77,900$48,000 more than last month");
  await expect(await lastTip(page, "Revenue won")).toContainText("$77,900 won");
  await expect(await lastTip(page, "Deals won")).toContainText("3 deals won");
  await expect(funnel).toHaveText([
    "New $1,003,400",
    "Qualified $914,500",
    "Proposal $764,900",
    "Negotiation $581,700",
    "Won $392,000",
  ]);
});

test("show all follow-ups and mark one done", async ({ page }) => {
  await page.goto("/");
  const followUps = section(page, "Follow-ups");
  await expect(followUps.getByRole("listitem")).toHaveCount(8);
  await followUps.getByRole("button", { name: "Show all 14" }).click();
  await expect(followUps.getByRole("listitem")).toHaveCount(14);
  await followUps.getByRole("button", { name: "Mark done: Send the revised quote" }).click();
  await expect(followUps.getByRole("listitem")).toHaveCount(13);
  await expect(section(page, "Overdue follow-ups")).toContainText("3Oldest is 6 days overdue");
  // With the keyboard, the focus moves on to the next one
  const [, first, second] = await followUps
    .getByRole("button", { name: /^Mark done/ })
    .evaluateAll((all) => all.map((button) => button.getAttribute("aria-label")!));
  await followUps.getByRole("button", { name: first, exact: true }).press("Enter");
  await expect(followUps.getByRole("listitem")).toHaveCount(12);
  await expect(followUps.getByRole("button", { name: second, exact: true })).toBeFocused();
  await followUps.getByRole("link", { name: "Print management" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Print management");
});

test("a change made in a second tab appears when the first regains focus", async ({ page, context }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("$422,600");
  const second = await context.newPage();
  await second.goto("/deals");
  await second.getByRole("button", { name: "Delete Multi-site rollout" }).click();
  await second.getByRole("button", { name: "Delete deal" }).click();
  await message(second, "Multi-site rollout deleted");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("$422,600");
  await page.bringToFront();
  // Playwright's pages always count as focused, so tell this one what Chrome would
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(page.getByRole("heading", { level: 1 })).toContainText("$374,600");
});
