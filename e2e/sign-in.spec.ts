import type { Page } from "@playwright/test";
import type { Contact, Deal } from "../frontend/src/api/types";
import { API, expect, signedIn, test } from "./app";
import { JANE, OMAR, PASSWORD } from "./stand-in";
import { card, column, drag, message } from "./tools";

const signInButton = (page: Page) => page.getByRole("button", { name: "Sign in" });
const heading = (page: Page) => page.getByRole("heading", { level: 1 });

async function signIn(page: Page, password = PASSWORD) {
  await page.getByLabel("Email").fill(JANE);
  await page.getByLabel("Password").fill(password);
  await page.keyboard.press("Enter");
}

test.describe("signed out", () => {
  test.use({ person: null, allowedErrors: [/status of 400/] });

  test("every page shows only the sign-in screen, and the API refuses", async ({ page }) => {
    const asked: string[] = [];
    page.on("request", (request) => {
      if (new URL(request.url()).pathname.startsWith("/api/")) asked.push(request.url());
    });
    for (const path of ["/", "/organizations", "/contacts/1", "/deals", "/deals/1", "/pipeline", "/nowhere"]) {
      await page.goto(path);
      await expect(signInButton(page)).toBeVisible();
      await expect(page.getByLabel("Email")).toBeFocused();
      await expect(page.getByRole("link")).toHaveCount(0);
    }
    expect(asked).toEqual([]);
    for (const path of ["/organizations", "/deals/1", "/dashboard", "/search?q=a", "/me", "/nowhere"])
      expect((await fetch(API + path)).status, path).toBe(401);
  });

  test("a wrong password, then the right one, opens the page that was asked for", async ({ page, context }) => {
    await page.goto("/deals");
    await signIn(page, "a guess");
    await expect(page.getByText("That email and password don't match")).toBeVisible();
    await expect(page.getByLabel("Email")).toHaveValue(JANE);
    await expect(page.getByLabel("Password")).toBeFocused();
    await signIn(page);
    await expect(heading(page)).toHaveText("Deals");
    await expect(page).toHaveURL("/deals");

    await page.reload();
    await expect(heading(page)).toHaveText("Deals");
    const second = await context.newPage();
    await second.goto("/contacts");
    await expect(heading(second)).toHaveText("Contacts");
  });
});

/** Makes the saved session need renewing, which the change to it then decides the outcome of. */
const expire = (page: Page, renewal?: string) =>
  page.evaluate((token) => {
    const session = JSON.parse(localStorage.getItem("accountable-session")!);
    const changes = { expires_at: 1, refresh_token: token ?? session.refresh_token };
    localStorage.setItem("accountable-session", JSON.stringify({ ...session, ...changes }));
  }, renewal);

test("a session is renewed without anyone noticing", async ({ page }) => {
  await page.goto("/contacts");
  await expect(heading(page)).toHaveText("Contacts");
  await expire(page);
  await page.goto("/deals");
  await expect(heading(page)).toHaveText("Deals");
  await expect(page.getByRole("table")).toBeVisible();
});

test.describe(() => {
  test.use({ allowedErrors: [/status of 400|Refresh Token Not Found/] });
  test("a session that ends comes back to the same page", async ({ page }) => {
    await page.goto("/contacts");
    await expect(heading(page)).toHaveText("Contacts");
    await expire(page, "used up");
    await page.reload();
    await expect(signInButton(page)).toBeVisible();
    await signIn(page);
    await expect(heading(page)).toHaveText("Contacts");
  });
});

test.describe(() => {
  test.use({ allowedErrors: [/ERR_FAILED/] });
  test("a lost connection doesn't sign anyone out", async ({ page }) => {
    await page.route("**/api/deals", (route) => route.abort());
    await page.goto("/deals");
    await expect(page.getByRole("alert")).toContainText("Check your internet connection");
    await page.unroute("**/api/deals");
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page.getByRole("table")).toBeVisible();
  });
});

test("records, changes and stage moves show who made them", async ({ page, browser, backend }) => {
  const contact = await backend.api<Contact>("POST", "/contacts", { name: "Zoe Zimmer" });
  const deal = await backend.api<Deal>("POST", "/deals", { name: "Zoe's desks", contact_id: contact.id });
  const omars = await browser.newContext({
    storageState: await signedIn(OMAR),
    viewport: { width: 1280, height: 720 },
  });
  const omar = await omars.newPage();
  await omar.goto(`/contacts/${contact.id}`);
  await omar.getByRole("button", { name: "Edit", exact: true }).click();
  await omar.getByLabel("Job title").fill("Buyer");
  await omar.getByRole("button", { name: "Save changes" }).click();
  await message(omar, "Zoe Zimmer saved");
  await omar.goto("/pipeline");
  await column(omar, "New").getByRole("group", { name: "Zoe's desks" }).scrollIntoViewIfNeeded();
  await drag(omar, "Zoe's desks", card(omar, "Kitchen equipment"));
  await expect(column(omar, "Proposal").getByRole("group", { name: "Zoe's desks" })).toBeVisible();
  await expect.poll(async () => (await backend.api<Deal>("GET", `/deals/${deal.id}`)).stage).toBe("Proposal");
  await omars.close();

  await page.goto(`/contacts/${contact.id}`);
  await expect(page.getByRole("region", { name: "Details" })).toContainText(
    /Added by Jane Smith on .*\. Last changed by Omar Reyes\./,
  );
  await expect(page.getByRole("region", { name: "Timeline" })).toContainText(/on Zoe's desks, added by Omar Reyes/);
  await page.goto(`/deals/${deal.id}`);
  await expect(page.getByRole("region", { name: "Details" })).toContainText("Last changed by Omar Reyes.");
  await page.goto("/deals/1");
  await expect(page.getByRole("region", { name: "Details" })).toContainText("Sample data, added on");
});
