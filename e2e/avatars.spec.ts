import type { Locator, Page } from "@playwright/test";
import type { Activity, Contact, Deal, Organization } from "../frontend/src/api/types";
import { expect, test, type Backend } from "./app";
import { day, makePicture, message, pictureColor, row, search } from "./tools";

const heading = (page: Page) => page.getByRole("heading", { level: 1 });
const main = (page: Page) => page.getByRole("main");
const dialog = (page: Page) => page.getByRole("dialog");
const region = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const edit = (page: Page) => page.getByRole("button", { name: "Edit", exact: true }).click();
const expectPicture = (place: Locator, color: string) => expect.poll(() => pictureColor(place)).toBe(color);

type File = { name: string; mimeType: string; buffer: Buffer };

async function choose(page: Page, file: File) {
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: /^(Add|Change) picture$/ }).click();
  await (await chooser).setFiles(file);
}

async function expectInitials(place: Locator, initials: string) {
  await expect(place.getByText(initials, { exact: true }).first()).toBeVisible();
  await expect(place.locator("img")).toHaveCount(0);
}

/** Checks something now, after a reload, and after the backend has restarted. */
async function stays(page: Page, backend: Backend, check: () => Promise<void>) {
  await check();
  await page.reload();
  await check();
  await backend.restart();
  await page.reload();
  await check();
}

/** A contact with a red picture and one without, each with a deal, an activity and the same organization. */
async function makeRecords(page: Page, backend: Backend) {
  await page.goto("/nowhere");
  const { base64 } = await makePicture(page);
  const organization = await backend.api<Organization>("POST", "/organizations", { name: "Aaa Pictures" });
  const make = async (name: string, avatar: string | null) => {
    const linked = { organization_id: organization.id };
    const contact = await backend.api<Contact>("POST", "/contacts", { name, avatar, ...linked });
    const deal = await backend.api<Deal>("POST", "/deals", {
      ...{ name: `Aaa deal of ${name}`, contact_id: contact.id },
      ...linked,
    });
    const activity = { type: "note", follow_up_date: day(-900) };
    await backend.api<Activity>("POST", "/activities", {
      ...activity,
      description: `Call ${name}`,
      contact_id: contact.id,
    });
    await backend.api<Activity>("POST", "/activities", {
      ...activity,
      description: `Quote ${name}`,
      deal_id: deal.id,
    });
    return { contact, deal };
  };
  return { organization, pat: await make("Aaa Pat", base64), kim: await make("Aaa Kim", null) };
}

test("add a contact with a picture, change it and remove it", async ({ page, backend }) => {
  await page.goto("/contacts");
  await page.getByRole("button", { name: "Add contact" }).click();
  await expect(page.getByLabel("Name")).toBeFocused();
  await page.getByLabel("Name").fill("Aaa Pat");
  await expectInitials(dialog(page), "AP");
  await choose(page, await makePicture(page, { color: "red", type: "image/jpeg" }));
  await expectPicture(dialog(page), "red");
  await dialog(page).getByRole("button", { name: "Add contact" }).click();
  await message(page, "Aaa Pat added");
  await expectPicture(row(page, "Aaa Pat"), "red");

  await page.getByRole("link", { name: "Aaa Pat", exact: true }).click();
  await expect(heading(page)).toHaveText("Aaa Pat");
  await stays(page, backend, () => expectPicture(main(page), "red"));

  await edit(page);
  await expectPicture(dialog(page), "red");
  await choose(page, await makePicture(page, { color: "blue", type: "image/webp" }));
  await expectPicture(dialog(page), "blue");
  await page.getByRole("button", { name: "Save changes" }).click();
  await message(page, "Aaa Pat saved");
  await stays(page, backend, () => expectPicture(main(page), "blue"));

  await edit(page);
  await page.getByRole("button", { name: "Remove picture" }).click();
  await expectInitials(dialog(page), "AP");
  await page.getByRole("button", { name: "Save changes" }).click();
  await message(page, "Aaa Pat saved");
  await stays(page, backend, () => expectInitials(main(page), "AP"));
});

test("a chosen picture isn't kept when the form is closed without saving", async ({ page }) => {
  await page.goto("/contacts/1");
  await expect(heading(page)).toBeVisible();
  for (const close of [
    () => page.getByRole("button", { name: "Cancel" }).click(),
    async () => {
      await page.keyboard.press("Escape"); // which keeps what was changed
      await expect(dialog(page)).toBeVisible();
      await page.reload();
    },
  ]) {
    await edit(page);
    await choose(page, await makePicture(page));
    await expectPicture(dialog(page), "red");
    await close();
    await expect(heading(page)).toBeVisible();
    await expect(page.locator("img")).toHaveCount(0);
  }
});

test.describe(() => {
  test.use({ allowedErrors: [/422/] }); // Chrome logs the refusal
  test("a picture that is refused says why, and the old one stays", async ({ page, backend }) => {
    const { pat } = await makeRecords(page, backend);
    await page.goto(`/contacts/${pat.contact.id}`);
    await edit(page);
    await expectPicture(dialog(page), "red");
    const text = { name: "photo.png", mimeType: "image/png", buffer: Buffer.from("Just text") };
    await choose(page, text);
    await expect(dialog(page).getByText(/^This file can't be read as a picture/)).toBeVisible();
    await expectPicture(dialog(page), "red");

    await choose(page, await makePicture(page, { color: "blue", width: 100, height: 300 }));
    await expect(dialog(page).getByText(/^This file can't be read/)).toHaveCount(0);
    await expectPicture(dialog(page), "blue");
    await page.getByLabel("Job title").fill("Buyer");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(dialog(page).getByText(/at least 128 pixels/)).toBeVisible();
    await expectPicture(dialog(page), "red");
    expect(await backend.api("GET", `/contacts/${pat.contact.id}`)).toMatchObject({
      avatar_version: pat.contact.avatar_version,
      job_title: null,
    });

    await page.getByRole("button", { name: "Save changes" }).click(); // the rest can still be saved
    await message(page, "Aaa Pat saved");
    await expect(region(page, "Details")).toContainText("Buyer");
    await expectPicture(main(page), "red");
  });
});

test("pictures and initials show wherever a contact is named", async ({ page, backend }) => {
  const { organization, pat, kim } = await makeRecords(page, backend);
  const both = async (place: (name: string) => Locator) => {
    await expectPicture(place("Aaa Pat"), "red");
    await expectInitials(place("Aaa Kim"), "AK");
  };

  await page.goto("/contacts");
  await both((name) => row(page, name));
  await page.goto("/deals");
  await both((name) => row(page, `Aaa deal of ${name}`));
  await page.goto(`/organizations/${organization.id}`);
  await both((name) => region(page, "Contacts").getByRole("listitem").filter({ hasText: name }));

  await page.goto("/");
  const item = (panel: string, text: string) => region(page, panel).getByRole("listitem").filter({ hasText: text });
  await both((name) => item("Follow-ups", `Call ${name}`));
  await both((name) => item("Follow-ups", `Quote ${name}`)); // on a deal, so the contact comes after it
  await both((name) => item("Recent activity", `Call ${name}`));

  await page.getByRole("combobox", { name: "Search everything" }).fill("aaa");
  await both((name) => page.getByRole("option", { name: new RegExp(`^${name}`) }));
  await expect(page.getByRole("group", { name: "Deals" }).locator("[aria-hidden]")).toHaveCount(0);

  for (const { contact, deal } of [pat, kim]) {
    const expectRight = (place: Locator) =>
      contact === pat.contact ? expectPicture(place, "red") : expectInitials(place, "AK");
    await page.goto(`/contacts/${contact.id}`);
    await expectRight(main(page));
    await edit(page);
    await expectRight(dialog(page));
    await page.goto(`/deals/${deal.id}`);
    await expectRight(region(page, "Details"));
  }
  await edit(page);
  await expect(page.getByLabel("Main contact").locator("option:checked")).toHaveText("Aaa Kim");
  await expect(dialog(page).locator("img")).toHaveCount(0);
});

test("pictures and initials are the same in light and dark mode", async ({ page, backend }) => {
  const { pat, kim } = await makeRecords(page, backend);
  /** The largest square inside the circle, because the page's color shows around it. */
  const shot = async (id: number) => {
    await page.goto(`/contacts/${id}`);
    const circle = main(page).locator("[aria-hidden]").first();
    await expect(circle).toBeVisible();
    if (id === pat.contact.id) await expectPicture(main(page), "red");
    await page.evaluate(() => document.fonts.ready);
    const { x, y, width, height } = (await circle.boundingBox())!;
    const [side, left, top] = [width * 0.66, x + width * 0.17, y + height * 0.17].map(Math.round) as [
      number,
      number,
      number,
    ];
    return (await page.screenshot({ clip: { x: left, y: top, width: side, height: side } })).toString("base64");
  };
  const light = [await shot(pat.contact.id), await shot(kim.contact.id)];
  expect(light[0]).not.toBe(light[1]);
  await page.getByRole("button", { name: "Menu for Jane Smith" }).click();
  await page.getByRole("menuitemradio", { name: "Dark" }).click();
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(4, 35, 46)");
  expect([await shot(pat.contact.id), await shot(kim.contact.id)]).toEqual(light);
});

test("a picture isn't asked for again after saving, or on returning to the window", async ({ page, backend }) => {
  await makeRecords(page, backend);
  const asked: string[] = [];
  page.on("request", (request) => {
    if (/\/(avatar|thumbnail)$/.test(request.url())) asked.push(request.url());
  });
  await page.goto("/contacts");
  await expectPicture(row(page, "Aaa Pat"), "red");
  expect(asked).toHaveLength(1);

  await page.getByRole("button", { name: "Edit Aaa Kim" }).click();
  await page.getByLabel("Job title").fill("Buyer");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(row(page, "Aaa Kim")).toContainText("Buyer");
  const listed = page.waitForResponse(/\/api\/contacts$/);
  // Playwright's pages always count as focused, so tell this one what Chrome would
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await listed;
  await page.getByRole("navigation").getByRole("link", { name: "Deals" }).click();
  await expectPicture(row(page, "Aaa deal of Aaa Pat"), "red");
  expect(asked).toHaveLength(1);
});

test.describe(() => {
  test.use({ allowedErrors: [/ERR_CACHE_MISS/] }); // Chrome's answer when it has no stored copy
  test("no picture is left after signing out", async ({ page, backend }) => {
    const { pat } = await makeRecords(page, backend);
    await page.goto(`/contacts/${pat.contact.id}`);
    await expectPicture(main(page), "red");
    await page.getByRole("button", { name: "Menu for Jane Smith" }).click();
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
    await expect(page.locator("img")).toHaveCount(0);
    const stored = await page.evaluate(async (id) => {
      const copy = await fetch(`/api/contacts/${id}/avatar`, { cache: "only-if-cached", mode: "same-origin" }).then(
        (answer) => answer.ok,
        () => false,
      );
      const kept = [localStorage, sessionStorage].map((store) => JSON.stringify(store)).join();
      return { copy, caches: await caches.keys(), images: kept.includes("image/") };
    }, pat.contact.id);
    expect(stored).toEqual({ copy: false, caches: [], images: false });
  });
});

test("choose, change and remove a picture without the mouse", async ({ page }) => {
  page.on("filechooser", () => {}); // starts catching them now: a key press wouldn't wait for that to begin
  await page.goto("/contacts/1");
  await page.getByRole("button", { name: "Edit", exact: true }).press("Enter");
  await expect(page.getByLabel("Name")).toBeFocused();
  await page.keyboard.press("Tab");
  for (const [button, color] of [
    ["Add picture", "red"],
    ["Change picture", "blue"],
  ] as const) {
    await expect(page.getByRole("button", { name: button })).toBeFocused();
    const file = await makePicture(page, { color });
    const chooser = page.waitForEvent("filechooser");
    await page.keyboard.press("Enter");
    await (await chooser).setFiles(file);
    await expectPicture(dialog(page), color);
  }
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Remove picture" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Add picture" })).toBeFocused();
  await expect(dialog(page).locator("img")).toHaveCount(0);
});

test("a long name leaves the picture whole, in the tables and on a deal's page", async ({ page, backend }) => {
  const name = "Aaa Wilhelmina Featherstonehaugh-Cholmondeley";
  const contact = await backend.api<Contact>("POST", "/contacts", { name });
  const deal = await backend.api<Deal>("POST", "/deals", { name: "Aaa deal", contact_id: contact.id });
  for (const address of ["/contacts", "/deals", `/deals/${deal.id}`]) {
    await page.goto(address);
    const link = main(page).getByRole("link", { name, exact: true });
    await expect(link).toHaveAttribute("title", name);
    const circle = (await main(page).getByText("AF", { exact: true }).boundingBox())!;
    expect([circle.width, circle.height]).toEqual([28, 28]);
    expect((await link.boundingBox())!.x).toBeGreaterThanOrEqual(circle.x + circle.width);
  }
  await page.goto("/contacts");
  await search(page, "AF"); // initials aren't searched
  await expect(row(page, name)).toHaveCount(0);
});

test("on the dashboard, a picture doesn't make its row taller, and initials fit in their circle", async ({
  page,
  backend,
}) => {
  const { id } = await backend.api<Contact>("POST", "/contacts", { name: "Wendy Wmmm" }); // the widest initials
  const call = { type: "call", contact_id: id, occurred_at: new Date().toISOString(), follow_up_date: day(-300) };
  await backend.api("POST", "/activities", { ...call, description: "Say hello" });
  await page.goto("/");
  for (const name of ["Recent activity", "Follow-ups"]) {
    const rows = page.getByRole("region", { name, exact: true }).getByRole("listitem");
    await expect(rows.filter({ hasText: "Say hello" })).toBeVisible();
    // The small line, with the circle or without
    const lines = await rows
      .locator("small")
      .evaluateAll((all) =>
        all.map((line) => [line.getBoundingClientRect().height, line.querySelector("[aria-hidden]") ? 1 : 0]),
      );
    const plain = await rows
      .locator("small")
      .first()
      .evaluate((line) => {
        line.querySelectorAll("[aria-hidden]").forEach((circle) => circle.remove());
        return line.getBoundingClientRect().height;
      });
    expect(
      lines.some(([, hasCircle]) => hasCircle),
      name,
    ).toBe(true);
    for (const [height] of lines) expect(height, name).toBeCloseTo(plain, 0);
  }
  await page.reload();
  const initials = region(page, "Follow-ups").getByText("WW", { exact: true });
  const { text, cutOff } = await initials.evaluate((circle) => {
    const range = document.createRange();
    range.selectNodeContents(circle);
    const [own, line] = [circle, circle.parentElement!].map((element) => element.getBoundingClientRect());
    return {
      text: range.getBoundingClientRect().width,
      cutOff: own!.top < line!.top || own!.bottom > line!.bottom,
    };
  });
  expect(cutOff).toBe(false);
  expect(text).toBeLessThanOrEqual(20); // as wide as the circle
});
