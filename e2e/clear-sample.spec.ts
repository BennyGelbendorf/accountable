import type { Contact } from "../frontend/src/api/types";
import { expect, test } from "./app";
import { cardNames, message, rowNames } from "./tools";

test("clear the sample data and keep the owner's own records", async ({ page, backend }) => {
  const sample = (await backend.api<Contact[]>("GET", "/contacts")).find((contact) => contact.name === "Priya Nair")!;
  const own = await backend.api<Contact>("POST", "/contacts", {
    name: "My contact",
    organization_id: sample.organization_id,
  });
  await backend.api("POST", "/deals", { name: "My deal", contact_id: sample.id, value_cents: 500_00 });
  await backend.api("POST", "/activities", { type: "note", description: "My note", contact_id: own.id });
  await backend.api("POST", "/activities", { type: "note", description: "Goes with Priya", contact_id: sample.id });

  await page.goto("/");
  await page.getByRole("button", { name: "Clear sample data" }).click();
  const question = page.getByRole("alertdialog");
  await expect(question).toContainText(
    "the 25 organizations, 60 contacts, 70 deals and 150 activities that came with Accountable",
  );
  await expect(question).toContainText("1 activity people logged on sample records will be deleted too.");
  await question.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("$423,100");
  await page.getByRole("button", { name: "Clear sample data" }).click();
  await question.getByRole("button", { name: "Clear sample data" }).click();
  await message(page, "Sample data cleared");

  for (const again of [
    async () => {},
    async () => {
      await backend.restart();
      await page.goto("/");
    },
  ]) {
    await again();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("$500");
    await expect(page.getByRole("button", { name: "Clear sample data" })).toHaveCount(0);
    await page.getByRole("navigation").getByRole("link", { name: "Contacts" }).click();
    await expect.poll(() => rowNames(page)).toEqual(["My contact"]);
    await page.getByRole("navigation").getByRole("link", { name: "Pipeline" }).click();
    await expect.poll(() => cardNames(page, "New")).toEqual(["My deal"]);
  }
});

test("every empty screen says how to add the first record", async ({ page, backend }) => {
  await backend.api("POST", "/sample-data/clear", {});
  for (const [address, title, add] of [
    ["/", "No open deals", "Add deal"],
    ["/organizations", "The companies you do business with", "Add organization"],
    ["/contacts", "The people you deal with", "Add contact"],
    ["/deals", "The sales you are working on", "Add deal"],
    ["/pipeline", "Your deals, stage by stage", "Add deal"],
  ] as const) {
    await page.goto(address);
    await expect(page.getByText(title)).toBeVisible();
    await expect(page.getByRole("button", { name: add, exact: true })).toBeVisible();
  }
  await page.getByRole("button", { name: "Add deal", exact: true }).click();
  await page.getByLabel("Name").fill("The first one");
  await page.getByRole("dialog").getByRole("button", { name: "Add deal" }).click();
  await expect.poll(() => cardNames(page, "New")).toEqual(["The first one"]);
  await expect(page.getByText("Your deals, stage by stage")).toHaveCount(0);

  await page.getByRole("heading", { name: "The first one" }).getByRole("link").click();
  await expect(page.getByText("Nothing logged yet")).toBeVisible();
});
