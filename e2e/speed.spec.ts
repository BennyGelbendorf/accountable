import { execFileSync } from "node:child_process";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./app";
import { PYTHON, root, settingsFor } from "./settings";
import { card, rowNames } from "./tools";

const LIMIT_MS = 1000;
const FILL = `
import io
from datetime import timedelta
from PIL import Image
from sqlalchemy import insert
from backend import avatars, clock, database as db, rules
now, today, n = clock.now(), clock.today(), 500

def photo(i):  # a cloud of color and some grain, which takes about as much room as a face
    cloud = Image.effect_noise((8, 8), 90).resize((512, 512), Image.Resampling.BICUBIC)
    grain = Image.effect_noise((512, 512), 12)
    image = Image.merge("RGB", (cloud, grain, cloud.rotate(90)))
    return dict(contact_id=i, version=str(i), avatar=avatars._webp(image), thumbnail=avatars._webp(image.resize((96, 96))))

photos = [photo(i) for i in range(20)]
with db.write() as c:
    for table in (db.activities, db.deals, db.contacts, db.organizations):
        c.execute(table.delete())
    c.execute(insert(db.organizations), [dict(id=i, name=f"Organization {i}", industry=f"Industry {i % 9}") for i in range(1, n + 1)])
    c.execute(insert(db.contacts), [dict(id=i, name=f"Contact {i}", email=f"c{i}@mail.example", organization_id=i, status=rules.CONTACT_STATUSES[i % 3]) for i in range(1, n + 1)])
    c.execute(insert(db.contact_avatars), [{**photos[i % 20], "contact_id": i, "version": str(i)} for i in range(1, n + 1)])
    c.execute(insert(db.deals), [dict(id=i, name=f"Deal {i}", organization_id=i, contact_id=i, stage=rules.STAGE_NAMES[i % 6], value_cents=i * 10000,
        probability=rules.STAGES[i % 6]["probability"], close_date=today - timedelta(days=i % 300), position=i // 6) for i in range(1, n + 1)])
    c.execute(insert(db.activities), [dict(type="note", description=f"Note {i}", deal_id=1 if i % 2 else i, occurred_at=now - timedelta(hours=i), follow_up_date=today) for i in range(1, n + 1)])
`;

test("every screen is ready within a second with 500 of each record @speed", async ({ page, backend }) => {
  await backend.stop();
  execFileSync(PYTHON, ["-c", FILL], { cwd: root, env: settingsFor(backend.database) });
  await backend.start();

  const link = (name: string) => (on: Page) => on.getByRole("link", { name, exact: true }).first();
  const newest = (on: Page) => on.getByText("Note 1", { exact: true }); // like the tables, the rest follows
  const heading = (name: string) => (on: Page) => on.getByRole("heading", { level: 1, name, exact: true });
  // The heading names the record, so the screen before can't be taken for it.
  const screens: [address: string, ready: (on: Page) => Locator, then?: (on: Page) => Locator][] = [
    ["/", (on) => on.getByRole("region", { name: "Follow-ups", exact: true })],
    ["/organizations", link("Organization 1")],
    ["/contacts", link("Contact 1")],
    ["/deals", link("Deal 1")],
    ["/pipeline", (on) => card(on, "Deal 6")],
    ["/organizations/1", heading("Organization 1")],
    ["/contacts/1", heading("Contact 1"), newest],
    ["/deals/1", heading("Deal 1"), newest],
  ];
  await page.goto("/nowhere"); // the app itself is loaded, as when someone moves between sections
  const taken: Record<string, number> = {};
  for (const [address, ready, then = ready] of screens) {
    const seen = async () => (await ready(page).isVisible()) && (await then(page).isVisible());
    const start = Date.now();
    await page.evaluate((to) => {
      history.pushState(null, "", to);
      dispatchEvent(new PopStateEvent("popstate"));
    }, address);
    await expect.poll(seen, { intervals: [20] }).toBe(true); // looks often, to measure closely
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
