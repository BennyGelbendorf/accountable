import { expect, test } from "./app";
import { day, message } from "./tools";

test("log a call with a follow-up on a deal, and follow it everywhere", async ({ page }) => {
  await page.goto("/deals");
  await page.getByRole("link", { name: "Solar panels" }).click();
  const timeline = page.getByRole("region", { name: "Timeline" });
  const entry = (text: string) => timeline.getByRole("listitem").filter({ hasText: text });

  await timeline.getByRole("button", { name: "Log activity" }).click();
  await page.getByLabel("Type").selectOption("Call");
  await page.getByLabel("Description").fill("Hana asked about the warranty");
  await page.getByLabel("Follow-up date").fill(day(-2));
  await page.getByRole("dialog").getByRole("button", { name: "Log activity" }).click();
  await message(page, "Call logged");
  await expect(timeline.getByRole("listitem").first()).toContainText("Hana asked about the warranty");
  await expect(entry("warranty")).toContainText("2 days overdue");

  // The app adds an entry for a stage change by itself
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByLabel("Stage").selectOption("Won");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(timeline.getByRole("listitem").first()).toContainText("Moved from Negotiation to Won");
  await expect(timeline.getByRole("listitem").first().getByRole("button")).toHaveCount(0);

  await page.getByRole("link", { name: "Hana Whitford" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hana Whitford");
  await expect(timeline.getByRole("listitem").nth(0)).toContainText("Moved from Negotiation to Won");
  await expect(timeline.getByRole("listitem").nth(1)).toContainText("on Solar panels");

  await page.getByRole("navigation").getByRole("link", { name: "Dashboard" }).click();
  const followUps = page.getByRole("region", { name: "Follow-ups", exact: true });
  await expect(followUps.getByRole("listitem").filter({ hasText: "warranty" })).toContainText("2 days overdue");
  await expect(page.getByRole("region", { name: "Overdue follow-ups" })).toContainText("5");
  const recent = page.getByRole("region", { name: "Recent activity" });
  await expect(recent.getByRole("listitem").nth(0)).toContainText("Moved from Negotiation to Won");
  await expect(recent.getByRole("listitem").nth(1)).toContainText("Hana asked about the warranty");
  await recent.getByRole("link", { name: "Solar panels" }).first().click();

  await page.getByRole("button", { name: "Edit Hana asked about the warranty" }).click();
  await page.getByLabel("Description").fill("Send the warranty");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(entry("Send the warranty")).toBeVisible();
  await entry("Send the warranty").getByRole("button", { name: "Mark done" }).click();
  await expect(entry("Send the warranty")).toContainText("done");
  await entry("Send the warranty").getByRole("button", { name: "Mark not done" }).click();
  await expect(entry("Send the warranty")).toContainText("2 days overdue");
  await page.getByRole("button", { name: "Delete Send the warranty" }).click();
  await page.getByRole("button", { name: "Delete activity" }).click();
  await expect(entry("Send the warranty")).toHaveCount(0);
});
