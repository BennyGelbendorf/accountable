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

const theSwitch = (page: Page) => page.getByRole("switch", { name: "Dark mode" });
const pageIs = (page: Page, color: string) => expect(page.locator("body")).toHaveCSS("background-color", color);

async function open(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
}

async function openInDark(page: Page, path = "/") {
  await open(page, path);
  await theSwitch(page).click();
  await pageIs(page, DARK_PAGE);
}

test("light is the default, even when the computer is set to dark", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await open(page, "/");
  await expect(theSwitch(page)).not.toBeChecked();
  await pageIs(page, LIGHT_PAGE);
});

test("the switch works, and the choice is remembered", async ({ page, context, backend }) => {
  await openInDark(page);
  await expect(theSwitch(page)).toBeChecked();
  await page.reload();
  await pageIs(page, DARK_PAGE);
  await expect(theSwitch(page)).toBeChecked();

  await backend.restart();
  const second = await context.newPage();
  await open(second, "/deals");
  await pageIs(second, DARK_PAGE);

  await theSwitch(second).click();
  await pageIs(second, LIGHT_PAGE);
  await second.reload();
  await expect(theSwitch(second)).not.toBeChecked();
  await pageIs(second, LIGHT_PAGE);
});

test("the switch is on every page", async ({ page }) => {
  for (const path of SCREENS) {
    await open(page, path);
    await pageIs(page, LIGHT_PAGE);
    await theSwitch(page).click();
    await pageIs(page, DARK_PAGE);
    await theSwitch(page).click();
  }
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

async function expectReadable(page: Page, where: string) {
  const { checked, problems } = await hardToRead(page);
  expect(checked, `${where}: texts checked`).toBeGreaterThan(8);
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

test("the switch works with the keyboard", async ({ page }) => {
  await open(page, "/");
  await page.getByRole("navigation").getByRole("link", { name: "Pipeline" }).focus();
  await page.keyboard.press("Tab");
  await expect(theSwitch(page)).toBeFocused();
  await expect(theSwitch(page)).toHaveCSS("outline-style", "solid");
  await expect(theSwitch(page)).toHaveCSS("outline-color", MIDNIGHT);
  await page.keyboard.press("Space");
  await expect(theSwitch(page)).toBeChecked();
  await pageIs(page, DARK_PAGE);
});
