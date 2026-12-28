import { spawnSync } from "node:child_process";
import { expect, test, type Backend } from "./app";
import type { Organization } from "../frontend/src/api/types";
import { root } from "./settings";
import { row } from "./tools";

/** Runs the real command, answering its question if it asks one. */
function seed(backend: Backend, answer = "") {
  const run = spawnSync("npm run --silent seed", {
    cwd: root,
    shell: true,
    input: `${answer}\n`,
    encoding: "utf8",
    env: { ...process.env, ACCOUNTABLE_DB: backend.database },
  });
  expect(run.status, run.stderr).toBe(0);
  return run.stdout;
}

test("resetting brings the sample data back, and asks before erasing own records", async ({ page, backend }) => {
  const [first] = await backend.api<Organization[]>("GET", "/organizations");
  await backend.api("DELETE", `/organizations/${first.id}`);
  const printed = seed(backend);
  expect(printed).toContain(backend.database);
  expect(printed).not.toContain("yes");
  await page.goto("/organizations");
  await expect(row(page, first.name)).toBeVisible();

  await backend.api("POST", "/organizations", { name: "Aardvark" });
  expect(seed(backend, "no")).toContain("It holds 1 record you added");
  await page.reload();
  await expect(row(page, "Aardvark")).toBeVisible();
  expect(seed(backend, "yes")).toContain("Done");
  await page.reload();
  await expect(row(page, first.name)).toBeVisible();
  await expect(row(page, "Aardvark")).toHaveCount(0);
});
