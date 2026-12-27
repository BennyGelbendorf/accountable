import { execFileSync } from "node:child_process";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./app";
import { PYTHON, root } from "./settings";
import { card, rowNames } from "./tools";

const LIMIT_MS = 1000;
const FILL = `
from datetime import timedelta
from sqlalchemy import insert
from backend import clock, database as db, rules
now, today, n = clock.now(), clock.today(), 500
with db.write() as c:
    for table in (db.activities, db.deals, db.contacts, db.organizations):
        c.execute(table.delete())
    c.execute(insert(db.organizations), [dict(id=i, name=f"Organization {i}", industry=f"Industry {i % 9}") for i in range(1, n + 1)])
    c.execute(insert(db.contacts), [dict(id=i, name=f"Contact {i}", email=f"c{i}@mail.example", organization_id=i, status=rules.CONTACT_STATUSES[i % 3]) for i in range(1, n + 1)])
    c.execute(insert(db.deals), [dict(id=i, name=f"Deal {i}", organization_id=i, contact_id=i, stage=rules.STAGE_NAMES[i % 6], value_cents=i * 10000,
        probability=rules.STAGES[i % 6]["probability"], close_date=today - timedelta(days=i % 300), position=i // 6) for i in range(1, n + 1)])
    c.execute(insert(db.activities), [dict(type="note", description=f"Note {i}", deal_id=1 if i % 2 else i, occurred_at=now - timedelta(hours=i), follow_up_date=today) for i in range(1, n + 1)])
`;

test("every screen is ready within a second with 500 of each record @speed", async ({ page, backend }) => {
  await backend.stop();
  execFileSync(PYTHON, ["-c", FILL], { cwd: root, env: { ...process.env, ACCOUNTABLE_DB: backend.database } });
  await backend.start();

  const link = (name: string) => (on: Page) => on.getByRole("link", { name, exact: true }).first();
  const screens: [address: string, ready: (on: Page) => Locator][] = [
    ["/", (on) => on.getByRole("region", { name: "Follow-ups", exact: true })],
    ["/organizations", link("Organization 1")],
    ["/contacts", link("Contact 1")],
    ["/deals", link("Deal 1")],
    ["/pipeline", (on) => card(on, "Deal 6")],
    ["/organizations/1", (on) => on.getByRole("heading", { level: 1 })],
    ["/contacts/1", (on) => on.getByText("Note 499")],
    ["/deals/1", (on) => on.getByText("Note 499")],
  ];
  await page.goto("/nowhere"); // the app itself is loaded, as when the owner moves between sections
  const taken: Record<string, number> = {};
  for (const [address, ready] of screens) {
    const target = ready(page);
    const start = Date.now();
    await page.evaluate((to) => { history.pushState(null, "", to); dispatchEvent(new PopStateEvent("popstate")); }, address);
    await target.waitFor();
    taken[address] = Date.now() - start;
  }

  await page.goto("/deals");
  await link("Deal 1")(page).waitFor();
  const start = Date.now();
  await page.getByRole("searchbox").pressSequentially("deal 499");
  await expect.poll(() => rowNames(page), { intervals: [20] }).toEqual(["Deal 499"]);
  taken["typing 8 letters in the search"] = Date.now() - start;

  console.log(taken);
  for (const [what, ms] of Object.entries(taken)) expect.soft(ms, `${what} took ${ms} ms`).toBeLessThan(LIMIT_MS);
});
