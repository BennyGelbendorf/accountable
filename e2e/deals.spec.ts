import { expect, test } from "./app";
import { message, row, rowNames, search } from "./tools";

test("stages, values and late dates fit in the table at the smallest window", async ({ page }) => {
  await page.setViewportSize({ width: 1265, height: 720 }); // 1280 less the scrollbar, which the tests' Chrome hides
  await page.goto("/deals");
  await page.getByRole("button", { name: "Add deal" }).click();
  await page.getByLabel("Name").fill("Largest with cents");
  await page.getByLabel("Value").fill("9,999,999.99");
  await page.getByRole("dialog").getByRole("button", { name: "Add deal" }).click();
  await expect(row(page, "Largest with cents")).toContainText("$9,999,999.99");
  await expect(page.getByRole("cell", { name: "Negotiation" }).first()).toBeVisible();
  await expect(page.getByRole("cell", { name: /^Late/ }).first()).toBeVisible();

  const cutOff = await page
    .locator("td:nth-child(4), td:nth-child(5), td:nth-child(7)")
    .evaluateAll((cells) =>
      cells.filter((cell) => cell.scrollWidth > cell.clientWidth).map((cell) => cell.textContent),
    );
  expect(cutOff).toEqual([]);
});

test("add, find, sort, edit and delete deals", async ({ page, backend }) => {
  await page.goto("/deals");
  await page.getByRole("button", { name: "Add deal" }).click();
  await page.getByLabel("Name").fill("Teapot order");
  await page.getByLabel("Main contact").selectOption({ label: "Priya Nair" });
  await expect(page.getByLabel("Organization").locator("option:checked")).toHaveText("Fenwick Tea");
  await page.getByLabel("Value").fill("1,250.50");
  await page.getByRole("dialog").getByRole("button", { name: "Add deal" }).click();
  await message(page, "Teapot order added");

  await search(page, "priya");
  await expect.poll(() => rowNames(page)).toEqual(["Packaging redesign", "Tea tins", "Teapot order"]);
  await expect(row(page, "Teapot order")).toContainText("$1,250.50");
  await expect(row(page, "Packaging redesign")).toContainText("Late");
  await page.getByRole("button", { name: "Stage" }).click();
  await expect.poll(() => rowNames(page)).toEqual(["Teapot order", "Packaging redesign", "Tea tins"]);
  await page.getByRole("button", { name: "Value" }).click();
  await page.getByRole("button", { name: "Value" }).click();
  await expect.poll(() => rowNames(page)).toEqual(["Packaging redesign", "Tea tins", "Teapot order"]);

  await page.getByRole("button", { name: "Edit Packaging redesign" }).click();
  await page.getByLabel("Stage").selectOption("Negotiation");
  await expect(page.getByLabel("Probability")).toHaveValue("75");
  await page.getByLabel("Probability").fill("80");
  await page.getByRole("button", { name: "Save changes" }).click();
  await message(page, "Packaging redesign saved");
  await expect(row(page, "Packaging redesign")).toContainText("80%");

  await page.getByRole("button", { name: "Delete Tea tins" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("Delete Tea tins?");
  await page.getByRole("button", { name: "Delete deal" }).click();
  await expect(row(page, "Tea tins")).toHaveCount(0);

  for (const again of [
    () => page.reload(),
    async () => {
      await backend.restart();
      await page.reload();
    },
  ]) {
    await again();
    await expect(row(page, "Packaging redesign")).toContainText("Negotiation");
    await expect(row(page, "Teapot order")).toContainText("Fenwick Tea");
    await expect(row(page, "Tea tins")).toHaveCount(0);
  }
});
