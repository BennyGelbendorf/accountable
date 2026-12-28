import { expect, test } from "./app";
import { message, rowNames } from "./tools";

test("filter contacts by status", async ({ page }) => {
  await page.goto("/contacts");
  for (const [status, count] of [
    ["Lead", 19],
    ["Qualified", 15],
    ["Customer", 26],
    ["All", 60],
  ] as const) {
    await page.getByRole("group", { name: "Status" }).getByRole("button", { name: status }).click();
    await expect.poll(async () => (await rowNames(page)).length).toBe(count);
  }
});

test("each page opens at its top, and going back returns to the same place", async ({ page }) => {
  await page.goto("/deals");
  await page.getByRole("link", { name: "Warehouse shelving" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Warehouse shelving");
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await page.goBack();
  await expect(page.getByRole("link", { name: "Warehouse shelving" })).toBeInViewport();
});

test("go from organization to contact to deal and back", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("link", { name: "Greenfield Gyms" }).click();
  await expect(page.getByRole("region", { name: "Contacts" }).getByRole("listitem")).toHaveCount(3);
  await expect(page.getByRole("region", { name: "Deals" }).getByRole("listitem")).toHaveCount(4);
  await page.getByRole("link", { name: "Marcus Greene" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Marcus Greene");
  await page.getByRole("region", { name: "Deals" }).getByRole("link", { name: "Multi-site rollout" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Multi-site rollout");
  await page.getByRole("link", { name: "Marcus Greene" }).click();
  await page.getByRole("region", { name: "Details" }).getByRole("link", { name: "Greenfield Gyms" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Greenfield Gyms");
});

for (const [kind, table, name] of [
  ["organization", "organizations", "Fenwick Tea"],
  ["contact", "contacts", "Priya Nair"],
  ["deal", "deals", "Packaging redesign"],
] as const) {
  test(`edit and delete from the page of one ${kind}`, async ({ page }) => {
    await page.goto(`/${table}`);
    await page.getByRole("link", { name, exact: true }).click();
    await page.getByRole("button", { name: "Edit", exact: true }).click();
    await page.getByLabel("Name").fill("Renamed");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Renamed");
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await page.getByRole("button", { name: `Delete ${kind}` }).click();
    await message(page, "Renamed deleted");
    await expect(page).toHaveURL(`/${table}`);
    await expect(page.getByRole("table")).not.toContainText("Renamed");
  });
}

test.describe(() => {
  test.use({ allowedErrors: [/404/] });
  test("a deleted record has a way back", async ({ page }) => {
    await page.goto("/deals/9999");
    await expect(page.getByRole("heading", { name: "We can't find that deal" })).toBeVisible();
    await page.getByRole("link", { name: "Go to deals" }).click();
    await expect(page).toHaveURL("/deals");
  });
});
