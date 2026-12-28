import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, sessionOf, test } from "./app";
import { ORIGIN, SUPABASE, WORK, root, settingsFor } from "./settings";
import { JANE } from "./stand-in";
import { card } from "./tools";

test("opens on the dashboard with sample data on every screen", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Dashboard" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("$422,600");
  await expect(page.getByRole("region", { name: "Revenue won" }).locator("svg").first()).toBeVisible();
  const loaded = await page.evaluate(async () => {
    const names = ['"Instrument Sans Variable"', '"Instrument Serif"', '"JetBrains Mono Variable"'];
    const faces = await Promise.all(names.map((name) => document.fonts.load(`16px ${name}`, "Accountable $1")));
    return faces.map((found) => found.length > 0 && found.every((face) => face.status === "loaded"));
  });
  expect(loaded).toEqual([true, true, true]);

  for (const [section, sample] of [
    ["Organizations", "Alder Street Clinic"],
    ["Contacts", "Aaron Cole"],
    ["Deals", "Annual service plan"],
  ] as const) {
    await page.getByRole("navigation").getByRole("link", { name: section }).click();
    await expect(page.getByRole("heading", { level: 1, name: section })).toBeVisible();
    await expect(page.getByRole("link", { name: sample, exact: true })).toBeVisible();
  }
  await page.getByRole("navigation").getByRole("link", { name: "Pipeline" }).click();
  await expect(card(page, "Multi-site rollout")).toBeVisible();
});

test("the top bar stays in view, and never covers what has the focus", async ({ page }) => {
  await page.goto("/deals");
  const deal = page.getByRole("table").getByRole("link", { name: "Annual service plan", exact: true });
  await expect(deal).toBeVisible();
  // Leaves the deal's name behind the top bar
  await deal.evaluate((link) => window.scrollBy(0, link.getBoundingClientRect().top - 20));
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(0);
  await expect(page.getByRole("combobox")).toBeInViewport({ ratio: 1 });

  await deal.focus();
  const bar = (await page.getByRole("banner").boundingBox())!;
  expect(bar.y).toBe(0);
  expect((await deal.boundingBox())!.y).toBeGreaterThanOrEqual(bar.height);

  await page.mouse.move(700, 400);
  await page.mouse.wheel(0, 5000);
  await expect(deal).not.toBeInViewport();
  await page.getByRole("banner").getByRole("button", { name: /Jane/ }).click();
  await expect(page.getByRole("menu")).toBeInViewport({ ratio: 1 });
});

test("an unknown address has a way back", async ({ page }) => {
  await page.goto("/nowhere");
  await expect(page.getByRole("heading", { name: "We can't find that page" })).toBeVisible();
  await page.getByRole("link", { name: "Go to the dashboard" }).click();
  await expect(page).toHaveURL("/");
});

test("other websites on this computer can't use the API", async () => {
  const headers = {
    Authorization: `Bearer ${(await sessionOf(JANE)).access_token}`,
    Origin: "http://localhost:3000",
    "Access-Control-Request-Method": "PATCH",
    "Access-Control-Request-Headers": "content-type",
  };
  for (const method of ["GET", "OPTIONS"]) {
    const response = await fetch(`${ORIGIN}/api/contacts`, { method, headers });
    expect(response.headers.get("access-control-allow-origin")).toBeNull();
    expect(response.ok, method).toBe(method === "GET");
  }
});

test("nothing about the database reaches the built frontend", async () => {
  const outDir = join(WORK, "dist");
  execFileSync(process.execPath, ["scripts/build.mjs", "--outDir", outDir, "--emptyOutDir"], {
    cwd: root,
    env: { ...settingsFor(""), DATABASE_URL: "the-secret-address" },
    stdio: ["ignore", "ignore", "inherit"],
  });
  const files = readdirSync(outDir, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile());
  const built = files.map((file) => readFileSync(join(file.parentPath, file.name), "latin1")).join("\n");
  expect(built).toContain(SUPABASE); // so the settings are in there
  expect(built).not.toContain("DATABASE_URL");
  expect(built).not.toContain("the-secret-address");
});
