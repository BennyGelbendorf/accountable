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

/** The first cell of every row in a table, from the top. */
export const rowNames = (page: Page) => page.getByRole("row").locator("td:first-child").allInnerTexts();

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
