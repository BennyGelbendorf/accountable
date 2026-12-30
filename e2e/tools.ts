import { type Locator, type Page } from "@playwright/test";
import { expect } from "./app";

/** The local date, some days from today, as the app stores it. */
export function day(offset = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export const row = (page: Page, name: string) =>
  page.getByRole("row").filter({ has: page.getByRole("link", { name, exact: true }) });

/** The name in every row of a table, from the top. It is the link: a contact's initials are beside it. */
export const rowNames = (page: Page) => page.getByRole("row").locator("td:first-child a").allInnerTexts();

/** The texts among these that don't fit where they are. */
export const cutOff = (places: Locator) =>
  places.evaluateAll((all) =>
    all.filter((place) => place.scrollWidth > place.clientWidth).map((place) => place.textContent),
  );

type Look = { color?: string; width?: number; height?: number; type?: "image/png" | "image/jpeg" | "image/webp" };

/** Draws a picture in the browser, as a file to choose in a form. */
export async function makePicture(page: Page, look: Look = {}) {
  const { color = "red", width = 300, height = 200, type = "image/png" } = look;
  const base64 = await page.evaluate(
    ([color, width, height, type]) => {
      const canvas = Object.assign(document.createElement("canvas"), { width, height });
      const pen = canvas.getContext("2d")!;
      pen.fillStyle = color;
      pen.fillRect(0, 0, width, height);
      return canvas.toDataURL(type).split(",")[1]!;
    },
    [color, width, height, type] as const,
  );
  return { name: "picture", mimeType: type, buffer: Buffer.from(base64, "base64"), base64 };
}

/** The color in the middle of the picture shown somewhere, once it has loaded: "red", "blue" or neither. */
export const pictureColor = async (place: Locator) => {
  if ((await place.locator("img").count()) !== 1) return "no picture";
  return place.locator("img").evaluate(async (image: HTMLImageElement) => {
    await image.decode();
    const pen = new OffscreenCanvas(image.naturalWidth, image.naturalHeight).getContext("2d")!;
    pen.drawImage(image, 0, 0);
    const middle = pen.getImageData(image.naturalWidth / 2, image.naturalHeight / 2, 1, 1).data;
    const [red, , blue] = middle;
    return red! > 200 && blue! < 60 ? "red" : blue! > 200 && red! < 60 ? "blue" : `other: ${middle.join()}`;
  });
};

export async function search(page: Page, text: string) {
  await page.getByRole("searchbox").fill(text);
}

export const message = (page: Page, text: string) =>
  expect(page.getByRole("region", { name: /Message/ }).getByText(text, { exact: true })).toBeVisible();

export const column = (page: Page, stage: string) => page.getByRole("region", { name: stage, exact: true });
export const card = (page: Page, name: string) => page.getByRole("group", { name, exact: true });
/** What the keyboard reaches on a card: its link, which also picks the card up. */
export const cardLink = (page: Page, name: string) => card(page, name).getByRole("link");
export const cardNames = (page: Page, stage: string) =>
  column(page, stage).getByRole("heading", { level: 3 }).allInnerTexts();

/** Drags a card with the mouse and drops it on the top or bottom part of another, or on a point. */
export async function drag(page: Page, name: string, target: Locator, part: "top" | "bottom" = "top") {
  const from = (await card(page, name).boundingBox())!;
  const to = (await target.boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + 20);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2 + 10, from.y + 30, { steps: 4 });
  // The library compares the dragged card's center with the others, so hold it by the same point throughout.
  const grab = { x: from.width / 2, y: 20 };
  const y = part === "top" ? to.y - from.height * 0.3 : to.y + to.height * 0.5;
  await page.mouse.move(to.x + grab.x, y + grab.y, { steps: 12 });
  await page.waitForTimeout(150); // the other cards slide out of the way
  await page.mouse.up();
}
