import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { card, drag, message } from "./tools";

const LIGHT_PAGE = "rgb(240, 244, 245)";
const DARK_PAGE = "rgb(4, 35, 46)";
const BLACK = "rgb(0, 0, 0)";
const SEA_MIST = "rgb(205, 216, 219)";
const MIDNIGHT = "rgb(7, 59, 76)";

const SCREENS = [
  "/",
  "/organizations",
  "/contacts",
  "/deals",
  "/pipeline",
  "/organizations/1",
  "/contacts/1",
  "/deals/1",
  "/nowhere",
];

const menuButton = (page: Page) => page.getByRole("button", { name: "Menu for Jane Smith" });
const theme = (page: Page, name: string) => page.getByRole("menuitemradio", { name });
const signInButton = (page: Page) => page.getByRole("button", { name: "Sign in" });
const pageIs = (page: Page, color: string) => expect(page.locator("body")).toHaveCSS("background-color", color);

async function open(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
}

async function choose(page: Page, name: "Light" | "Dark" | "System") {
  await menuButton(page).click();
  await theme(page, name).click();
  await expect(page.getByRole("menu")).toHaveCount(0);
}

async function expectChosen(page: Page, name: string) {
  await menuButton(page).click();
  await expect(theme(page, name)).toBeChecked();
  await page.keyboard.press("Escape");
}

async function openInDark(page: Page, path = "/") {
  await open(page, path);
  await choose(page, "Dark");
  await pageIs(page, DARK_PAGE);
}

test("light is the default, even when the computer is set to dark", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await open(page, "/");
  await expectChosen(page, "Light");
  await pageIs(page, LIGHT_PAGE);
});

test("a choice of dark is remembered after a reload and a restart, and light after it", async ({
  page,
  context,
  backend,
}) => {
  await openInDark(page);
  await expectChosen(page, "Dark");
  await page.reload();
  await pageIs(page, DARK_PAGE);
  await expectChosen(page, "Dark");

  await backend.restart();
  const second = await context.newPage();
  await open(second, "/deals");
  await pageIs(second, DARK_PAGE);
  await choose(second, "Light");
  await pageIs(second, LIGHT_PAGE);
  await second.reload();
  await expectChosen(second, "Light");
  await pageIs(second, LIGHT_PAGE);
});

test("system follows the device while the app is open, and after a reload", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await open(page, "/");
  await choose(page, "System");
  await pageIs(page, LIGHT_PAGE);
  await page.emulateMedia({ colorScheme: "dark" });
  await pageIs(page, DARK_PAGE);
  await page.reload();
  await pageIs(page, DARK_PAGE);
  await expectChosen(page, "System");
});

test("the menu is on every page, with who is signed in", async ({ page }) => {
  for (const path of SCREENS) {
    await open(page, path);
    await menuButton(page).click();
    await expect(page.getByRole("menu")).toContainText("Jane Smithjane.smith@example.com");
    await expect(page.getByRole("menuitem", { name: "Sign out" })).toBeVisible();
  }
});

test("signing out in one tab signs out the other, and keeps the theme", async ({ page, context }) => {
  await openInDark(page, "/contacts");
  const second = await context.newPage();
  await open(second, "/deals");
  await menuButton(page).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  for (const tab of [page, second]) {
    await expect(signInButton(tab)).toBeVisible();
    await expect(tab.getByRole("table")).toHaveCount(0);
    await pageIs(tab, DARK_PAGE);
    await expectReadable(tab, "the sign-in screen", 5);
  }
  await page.reload();
  await expect(signInButton(page)).toBeVisible();
});

test("opens in dark mode without showing a white page first", async ({ page }) => {
  await openInDark(page);
  let start = () => {};
  const held = new Promise<void>((resolve) => (start = resolve));
  await page.route("**/src/main.tsx*", async (route) => {
    await held;
    await route.continue();
  });
  await page.reload({ waitUntil: "commit" });
  await expect(page.locator("#root")).toBeEmpty();
  const blank = (await page.screenshot()).toString("base64");
  start();
  await pageIs(page, DARK_PAGE);

  const brightest = await page.evaluate(async (png) => {
    const image = new Image();
    image.src = `data:image/png;base64,${png}`;
    await image.decode();
    const canvas = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
    canvas.drawImage(image, 0, 0);
    return canvas.getImageData(0, 0, image.width, image.height).data.reduce((top, value, index) => {
      const isColor = index % 4 !== 3; // the fourth is how opaque it is
      return isColor && value > top ? value : top;
    }, 0);
  }, blank);
  expect(brightest).toBeLessThan(60);
});

test("charts, tooltips, forms, confirmations and messages follow", async ({ page }) => {
  await openInDark(page);
  const chart = page.getByRole("region", { name: "Revenue won" });
  await expect(chart).toHaveCSS("background-color", BLACK);
  await expect(chart.locator(".recharts-cartesian-grid line").first()).toHaveCSS("stroke", "rgb(11, 52, 66)");
  await expect(chart.locator("svg text").first()).toHaveCSS("fill", "rgb(159, 179, 186)");
  await page.getByRole("region", { name: "Open pipeline by stage" }).getByRole("link").first().hover();
  const tip = page.locator("[data-radix-popper-content-wrapper] > *");
  await expect(tip).toHaveCSS("background-color", SEA_MIST);
  await expect(tip).toHaveCSS("color", MIDNIGHT);

  await open(page, "/deals");
  await page.getByRole("button", { name: "Add deal" }).click();
  await expect(page.getByRole("dialog")).toHaveCSS("background-color", BLACK);
  await expect(page.getByLabel("Name")).toHaveCSS("background-color", DARK_PAGE);
  await expect(page.getByLabel("Close date")).toHaveCSS("color-scheme", "dark");
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: "Delete Annual service plan" }).click();
  await expect(page.getByRole("alertdialog")).toHaveCSS("background-color", BLACK);
  await page.getByRole("button", { name: "Delete deal" }).click();
  await message(page, "Annual service plan deleted");
  const said = page.getByRole("region", { name: /Message/ }).getByRole("listitem");
  await expect(said).toHaveCSS("background-color", SEA_MIST);
  await expect(said).toHaveCSS("color", MIDNIGHT);
});

test.describe(() => {
  test.use({ allowedErrors: [/500/] });
  test("a message that something failed stays red", async ({ page }) => {
    await openInDark(page, "/pipeline");
    await page.route("**/move", (route) => route.fulfill({ status: 500, body: "" }));
    await drag(page, "Office fit-out", card(page, "Kitchen equipment"));
    const said = page.getByRole("region", { name: /Message/ }).getByRole("listitem");
    await expect(said).toContainText("The deal wasn't moved");
    await expect(said).toHaveCSS("background-color", "rgb(194, 38, 76)");
    await expect(said).toHaveCSS("color", "rgb(255, 255, 255)");
  });
});

/** Every text on the page whose contrast with what is behind it is too low: 5:1, or 3:1 if large and bold. */
const hardToRead = (page: Page) =>
  page.evaluate(() => {
    type Color = number[]; // red, green, blue and how opaque it is
    const canvas = new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: true })!;
    const read = (color: string): Color => {
      canvas.clearRect(0, 0, 1, 1);
      canvas.fillStyle = color;
      canvas.fillRect(0, 0, 1, 1);
      const [red, green, blue, opaque] = canvas.getImageData(0, 0, 1, 1).data;
      return [red!, green!, blue!, opaque! / 255];
    };
    const over = (top: Color, under: Color) =>
      [0, 1, 2].map((index) => top[index]! * top[3]! + under[index]! * (1 - top[3]!)).concat(1);
    const luminance = (color: Color) =>
      [0.2126, 0.7152, 0.0722].reduce((total, weight, index) => {
        const part = color[index]! / 255;
        return total + weight * (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4);
      }, 0);

    /** A funnel label is drawn over the stage's shape, which is beside it in the page and not around it. */
    const shapeUnder = (element: Element) => {
      const label = element.closest("li button > span:last-child");
      const shape = label?.previousElementSibling;
      if (!shape || getComputedStyle(shape).clipPath === "none") return;
      const isBeside = !!(label as HTMLElement).style.left;
      return isBeside ? undefined : read(getComputedStyle(shape).backgroundColor);
    };
    const behind = (element: Element) => {
      const layers = [shapeUnder(element) ?? [0, 0, 0, 0]];
      for (let at: Element | null = element; at; at = at.parentElement)
        layers.push(read(getComputedStyle(at).backgroundColor));
      return layers.reduceRight((under, layer) => over(layer, under), [255, 255, 255, 1]);
    };

    const problems = new Set<string>();
    let checked = 0;
    const check = (element: Element, text: string, part?: string) => {
      const style = getComputedStyle(element, part);
      const fill = behind(element);
      const ink = over(read(element instanceof SVGElement ? style.fill : style.color), fill);
      const [lighter, darker] = [luminance(ink), luminance(fill)].sort((a, b) => b - a);
      const contrast = (lighter! + 0.05) / (darker! + 0.05);
      const isLarge = parseFloat(style.fontSize) >= 18.66 && Number(style.fontWeight) >= 650;
      checked++;
      if (contrast < (isLarge ? 3 : 5)) problems.add(`"${text}" ${contrast.toFixed(2)}`);
    };

    const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) {
      const element = texts.currentNode.parentElement!;
      const text = texts.currentNode.textContent!.trim();
      const { width, height } = element.getBoundingClientRect();
      const isSeen = width > 1 && height > 1 && element.checkVisibility({ visibilityProperty: true });
      if (text && isSeen && !element.closest("option, script, style")) check(element, text);
    }
    for (const field of document.querySelectorAll("input, select, textarea"))
      check(
        field,
        field.getAttribute("name") ?? "search",
        field.matches(":placeholder-shown") ? "::placeholder" : undefined,
      );
    return { checked, problems: [...problems] };
  });

async function expectReadable(page: Page, where: string, atLeast = 9) {
  const { checked, problems } = await hardToRead(page);
  expect(checked, `${where}: texts checked`).toBeGreaterThanOrEqual(atLeast);
  expect(problems, where).toEqual([]);
}

test.describe(() => {
  test.use({ allowedErrors: [/422/] });
  test("all text is easy to read in dark mode", async ({ page }) => {
    await openInDark(page);
    for (const path of SCREENS) {
      await open(page, path);
      await page.waitForLoadState("networkidle");
      await expectReadable(page, path);
    }
    await open(page, "/deals");
    await menuButton(page).click();
    await expect(page.getByRole("menu")).toHaveCSS("background-color", "rgb(11, 52, 66)");
    await expectReadable(page, "the menu");
    await page.keyboard.press("Escape");
    await page.getByRole("combobox").fill("a");
    await expect(page.getByRole("option").first()).toBeVisible();
    await expectReadable(page, "the search results");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Add deal" }).click();
    await page.getByLabel("Value").fill("-1");
    await page.getByRole("dialog").getByRole("button", { name: "Add deal" }).click();
    await expect(page.locator("[aria-invalid]").first()).toBeVisible();
    await expectReadable(page, "a form with errors");
    await page.getByRole("button", { name: "Cancel" }).click();
    await page.getByRole("button", { name: "Delete Annual service plan" }).click();
    await expect(page.getByRole("button", { name: "Delete deal" })).toBeEnabled();
    await expectReadable(page, "a confirmation");
  });
});

test("the menu works with the keyboard", async ({ page }) => {
  await open(page, "/");
  await page.getByRole("combobox").focus();
  await page.keyboard.press("Tab");
  await expect(menuButton(page)).toBeFocused();
  await expect(menuButton(page)).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("Enter");
  await expect(theme(page, "Light")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(theme(page, "Dark")).toBeFocused();
  await page.keyboard.press("Enter");
  await pageIs(page, DARK_PAGE);
  await expect(menuButton(page)).toBeFocused();
});
