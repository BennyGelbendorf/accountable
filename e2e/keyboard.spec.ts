import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { message, row } from "./tools";

/** Presses Tab until the wanted control has the focus, checking that the focus can be seen each time. */
async function tabTo(page: Page, name: string) {
  for (let presses = 0; presses < 60; presses++) {
    await page.keyboard.press("Tab");
    const focused = await page.evaluate(() => {
      const element = document.activeElement as HTMLElement;
      const { outlineStyle, outlineWidth } = getComputedStyle(element);
      return {
        name: element.getAttribute("aria-label") ?? element.textContent,
        seen: outlineStyle === "solid" && parseFloat(outlineWidth) >= 2,
      };
    });
    expect(focused.seen, `the focus can't be seen on "${focused.name}"`).toBe(true);
    if (focused.name === name) return;
  }
  throw new Error(`Tab never reached "${name}"`);
}

test("add, edit and delete a deal without the mouse", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await tabTo(page, "Deals");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("table")).toBeVisible();

  await tabTo(page, "Add deal");
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Name")).toBeFocused();
  await page.keyboard.type("AAA first");
  await page.keyboard.press("Tab");
  await page.keyboard.type("Priya");
  await expect(page.getByLabel("Main contact").locator("option:checked")).toHaveText("Priya Nair");
  // Typing chose Paul Nowak of Pinecrest Schools on the way
  await expect(page.getByLabel("Organization").locator("option:checked")).toHaveText("Fenwick Tea");
  await page.keyboard.press("Enter");
  if (await page.getByRole("dialog").isVisible()) {
    // Enter opens the list in some versions of Chrome
    await page.getByLabel("Name").focus();
    await page.keyboard.press("Enter");
  }
  await message(page, "AAA first added");
  await expect(page.getByRole("button", { name: "Add deal" })).toBeFocused();

  await expect(row(page, "AAA first")).toBeVisible();
  await tabTo(page, "Edit AAA first");
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Name")).toBeFocused();
  await page.keyboard.press("End");
  await page.keyboard.type(" edited");
  await page.keyboard.press("Enter");
  await message(page, "AAA first edited saved");
  await expect(row(page, "AAA first edited")).toBeVisible();

  await tabTo(page, "Delete AAA first edited");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Delete deal" })).toBeEnabled();
  await tabTo(page, "Delete deal");
  await page.keyboard.press("Enter");
  await expect(row(page, "AAA first edited")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Delete Annual service plan" })).toBeFocused(); // the next row

  await page.goto("/deals/1");
  await page.getByRole("button", { name: "Delete", exact: true }).press("Enter");
  await expect(page.getByRole("button", { name: "Delete deal" })).toBeEnabled(); // until then, Enter would press Cancel
  await page.getByRole("button", { name: "Delete deal" }).press("Enter");
  await expect(page).toHaveURL("/deals");
  await expect(page.getByRole("main")).toBeFocused();
});
