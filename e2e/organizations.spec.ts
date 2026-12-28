import type { Contact } from "../frontend/src/api/types";
import { expect, test } from "./app";
import { message, row, rowNames, search } from "./tools";

test.use({ allowedErrors: [/422/] }); // from the field that is wrong at first

test("add, find, sort, edit and delete organizations", async ({ page, backend }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Add organization" }).click();
  const form = page.getByRole("dialog");
  await expect(form.getByLabel("Name")).toBeFocused();
  await form.getByLabel("Website").fill("javascript:alert(1)");
  await form.getByLabel("Name").fill("Aardvark Tiles");
  await form.getByLabel("Industry").fill("Ceramics");
  await form.getByRole("button", { name: "Add organization" }).click();
  await expect(form.getByText("Enter a website such as example.com")).toBeVisible();
  await form.getByLabel("Website").fill("aardvark.example");
  await form.getByRole("button", { name: "Add organization" }).click();
  await message(page, "Aardvark Tiles added");

  await search(page, "CERAM");
  await expect.poll(() => rowNames(page)).toEqual(["Aardvark Tiles"]);
  await expect(page.getByRole("link", { name: "aardvark.example" })).toHaveAttribute(
    "href",
    "https://aardvark.example",
  );
  await search(page, "");
  await page.getByRole("button", { name: "Open value" }).click();
  await page.getByRole("button", { name: "Open value" }).click();
  await expect.poll(async () => (await rowNames(page))[0]).toBe("Greenfield Gyms");

  await page.getByRole("button", { name: "Edit Aardvark Tiles" }).click();
  await page.getByLabel("Name").fill("Aardvark Stone");
  await page.getByRole("button", { name: "Save changes" }).click();
  await message(page, "Aardvark Stone saved");

  await page.getByRole("button", { name: "Delete Greenfield Gyms" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("Delete Greenfield Gyms?");
  await expect(page.getByRole("alertdialog")).toContainText(
    "Its 3 contacts and 4 deals will be kept, without an organization.",
  );
  await page.getByRole("button", { name: "Delete organization" }).click();
  await expect(row(page, "Greenfield Gyms")).toHaveCount(0);

  for (const again of [
    () => page.reload(),
    async () => {
      await backend.restart();
      await page.reload();
    },
  ]) {
    await again();
    await expect(row(page, "Aardvark Stone")).toContainText("Ceramics");
    await expect(row(page, "Greenfield Gyms")).toHaveCount(0);
  }
  const contacts = await backend.api<Contact[]>("GET", "/contacts");
  expect(contacts).toHaveLength(60);
  expect(contacts.find((contact) => contact.name === "Marcus Greene")!.organization_id).toBeNull();
});
