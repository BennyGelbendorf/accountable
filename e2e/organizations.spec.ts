import type { Contact, Organization } from "../frontend/src/api/types";
import { expect, test } from "./app";
import { cutOff, message, row, rowNames, search } from "./tools";

test.use({ allowedErrors: [/422/] }); // from the field that is wrong at first

test("a large open value fits in the table at the smallest window", async ({ page, backend }) => {
  await page.setViewportSize({ width: 1265, height: 720 }); // 1280 less the scrollbar, which the tests' Chrome hides
  const { id } = await backend.api<Organization>("POST", "/organizations", { name: "Aaa Largest" });
  const amounts = [9_999_999_999, 9_999_999_999]; // adds up to $199,999,999.98
  for (const value_cents of amounts)
    await backend.api("POST", "/deals", { name: "Large", organization_id: id, value_cents });
  await page.goto("/organizations");
  await expect(row(page, "Aaa Largest").getByTitle("$199,999,999.98")).toBeVisible();
  expect(await cutOff(page.locator("td:nth-child(6)"))).toEqual([]);
});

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
