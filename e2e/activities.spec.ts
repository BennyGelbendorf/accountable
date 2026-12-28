import type { Activity, Deal } from "../frontend/src/api/types";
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

test("a date typed only in part isn't saved as no date", async ({ page, backend }) => {
  const [deal] = await backend.api<Deal[]>("GET", "/deals");
  const dialog = page.getByRole("dialog");
  const problem = dialog.getByText("Enter a complete date, or clear it");
  await page.goto(`/deals/${deal.id}`);

  await page.getByRole("button", { name: "Log activity" }).click();
  const followUp = page.getByLabel("Follow-up date");
  await followUp.focus();
  await page.keyboard.type("1230"); // no year
  await dialog.getByRole("button", { name: "Log activity" }).click();
  await expect(problem).toBeVisible(); // together with the missing description
  await page.getByLabel("Description").fill("Call about the date");
  await dialog.getByRole("button", { name: "Log activity" }).click();
  await expect(problem).toBeVisible();
  await expect(followUp).toBeFocused();
  await followUp.fill(day(3));
  await dialog.getByRole("button", { name: "Log activity" }).click();
  await message(page, "Note logged");
  const [logged] = await backend.api<Activity[]>("GET", `/deals/${deal.id}/timeline`);
  expect(logged).toMatchObject({ description: "Call about the date", follow_up_date: day(3) });

  await page.getByRole("button", { name: "Edit", exact: true }).click();
  const closeDate = page.getByLabel("Expected close date");
  await closeDate.focus();
  await page.keyboard.press("Delete"); // only the month
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(problem).toBeVisible();
  expect((await backend.api<Deal>("GET", `/deals/${deal.id}`)).close_date).toBe(deal.close_date);
  await closeDate.fill(""); // cleared on purpose
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(dialog).toHaveCount(0);
  expect((await backend.api<Deal>("GET", `/deals/${deal.id}`)).close_date).toBeNull();
});

test("choosing Won with a date half typed keeps the expected date the deal had", async ({ page, backend }) => {
  const deal = await backend.api<Deal>("POST", "/deals", { name: "Half typed", close_date: day(40) });
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByLabel("Expected close date").focus();
  await page.keyboard.press("Delete"); // only the month
  await page.getByLabel("Stage").selectOption("Won");
  await page.getByRole("button", { name: "Save changes" }).click();
  await message(page, "Half typed saved");
  expect(await backend.api("GET", `/deals/${deal.id}`)).toMatchObject({
    close_date: day(),
    expected_close_date: day(40),
  });
});

test("marking a follow-up done keeps the keyboard's place in the timeline", async ({ page, backend }) => {
  const deal = await backend.api<Deal>("POST", "/deals", { name: "Place" });
  await backend.api("POST", "/activities", {
    type: "note",
    description: "Follow",
    deal_id: deal.id,
    follow_up_date: day(1),
  });
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole("button", { name: "Mark done" }).press("Enter");
  await expect(page.getByRole("button", { name: "Mark not done" })).toBeFocused();
});

test.describe(() => {
  test.use({ allowedErrors: [/422/] }); // Chrome logs the refusal
  test("a year typed with two digits is refused beside the field", async ({ page }) => {
    await page.goto("/deals/1");
    await page.getByRole("button", { name: "Log activity" }).click();
    const dialog = page.getByRole("dialog");
    await page.getByLabel("Description").fill("Two digits");
    await page.getByLabel("Follow-up date").focus();
    await page.keyboard.type("123027");
    await dialog.getByRole("button", { name: "Log activity" }).click();
    await expect(page.getByLabel("Follow-up date")).toHaveAccessibleDescription(
      "Enter a date in 2000 or later, with the year in full",
    );
    await page.getByLabel("Follow-up date").fill(day(2));
    await dialog.getByRole("button", { name: "Log activity" }).click();
    await message(page, "Note logged");
  });
});

test("a long timeline shows every entry", async ({ page, backend }) => {
  const deal = await backend.api<Deal>("POST", "/deals", { name: "Long story" });
  for (let i = 1; i <= 60; i++)
    await backend.api("POST", "/activities", { type: "note", description: `Note ${i}`, deal_id: deal.id });
  await page.goto(`/deals/${deal.id}`);
  await expect(page.getByRole("region", { name: "Timeline" }).getByRole("listitem")).toHaveCount(60);
});
