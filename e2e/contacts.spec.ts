import { expect, test } from "./app";
import { message, row, rowNames, search } from "./tools";

test.use({ allowedErrors: [/422/] }); // from the field that is wrong at first

test("a job title too long for the table is shown in full on hover", async ({ page }) => {
  await page.goto("/contacts");
  await expect(row(page, "Aaron Cole").getByTitle("Training coordinator", { exact: true })).toBeVisible();
});

test("add, find, sort, edit and delete contacts", async ({ page, backend }) => {
  await page.goto("/contacts");
  await page.getByRole("button", { name: "Add contact" }).click();
  await page.getByLabel("Name").fill("Aaliyah Abbott");
  await page.getByLabel("Email").fill("not an email");
  await page.getByLabel("Organization").selectOption({ label: "Fenwick Tea" });
  await page.getByRole("dialog").getByRole("button", { name: "Add contact" }).click();
  await expect(page.getByText("Enter an email address such as name@example.com")).toBeVisible();
  await page.getByLabel("Email").fill("aaliyah@fenwicktea.example");
  await page.getByRole("dialog").getByRole("button", { name: "Add contact" }).click();
  await message(page, "Aaliyah Abbott added");
  await expect(row(page, "Aaliyah Abbott")).toContainText("Lead");
  expect((await rowNames(page))[0]).toBe("Aaliyah Abbott");

  await search(page, "fenwick tea");
  await expect.poll(() => rowNames(page)).toEqual(["Aaliyah Abbott", "Edward Fenwick", "Priya Nair"]);
  await page.getByRole("button", { name: "Status", exact: true }).click();
  await page.getByRole("button", { name: "Status", exact: true }).click();
  await expect.poll(async () => (await rowNames(page))[0]).toBe("Priya Nair");

  await page.getByRole("button", { name: "Edit Aaliyah Abbott" }).click();
  await page.getByRole("dialog").getByLabel("Status").selectOption("Customer");
  await page.getByRole("button", { name: "Save changes" }).click();
  await message(page, "Aaliyah Abbott saved");

  await page.getByRole("button", { name: "Delete Priya Nair" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("Their 2 deals will be kept, without a main contact.");
  await page.getByRole("button", { name: "Delete contact" }).click();
  await expect(row(page, "Priya Nair")).toHaveCount(0);

  for (const again of [
    () => page.reload(),
    async () => {
      await backend.restart();
      await page.reload();
    },
  ]) {
    await again();
    await expect(row(page, "Aaliyah Abbott")).toContainText("Customer");
    await expect(row(page, "Priya Nair")).toHaveCount(0);
  }
});

test("a long table shows every row, and going back returns to the same place", async ({ page }) => {
  await page.goto("/contacts");
  await expect.poll(async () => (await rowNames(page)).length).toBe(60);
  await page.getByRole("link", { name: "Zoe Bennett", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Zoe Bennett");
  await page.goBack();
  await expect(page.getByRole("link", { name: "Zoe Bennett", exact: true })).toBeInViewport();
});
