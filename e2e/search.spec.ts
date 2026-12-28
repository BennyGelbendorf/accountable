import type { Page } from "@playwright/test";
import type { Deal } from "../frontend/src/api/types";
import { expect, test } from "./app";

const box = (page: Page) => page.getByRole("combobox", { name: "Search everything" });
const heading = (page: Page) => page.getByRole("heading", { level: 1 });

test("find an organization, a contact and a deal from any page, and open each", async ({ page }) => {
  await page.goto("/pipeline");
  for (const [typed, name, address] of [
    ["fENWICK", "Fenwick Tea", /organizations\/\d+$/],
    ["nair PRI", "Priya Nair", /contacts\/\d+$/],
    ["packaging", "Packaging redesign", /deals\/\d+$/],
  ] as const) {
    await box(page).fill(typed);
    await page.getByRole("option", { name: new RegExp(`^${name}`) }).click();
    await expect(heading(page)).toHaveText(name);
    await expect(page).toHaveURL(address);
    await expect(box(page)).toHaveValue("");
    await expect(page.getByRole("listbox")).toHaveCount(0);
  }
});

test("search with only the keyboard, and see how many more there are", async ({ page, backend }) => {
  const added = await Promise.all(
    Array.from({ length: 7 }, (_, n) => backend.api<Deal>("POST", "/deals", { name: `Élan ${n + 1}`, stage: "Won" })),
  );
  await page.goto("/");
  await expect(heading(page)).toBeVisible();
  await box(page).focus();
  await page.keyboard.type("élan");
  await expect(page.getByRole("option")).toHaveCount(5);
  await expect(page.getByRole("group", { name: "Deals" })).toContainText("2 more");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(heading(page)).toHaveText("Élan 3");
  await expect(page).toHaveURL(`/deals/${added.find(({ name }) => name === "Élan 3")!.id}`);

  await box(page).focus();
  await page.keyboard.type("acmee");
  await expect(page.getByText("Nothing called acmee")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByText("Nothing called acmee")).toBeHidden();
});
