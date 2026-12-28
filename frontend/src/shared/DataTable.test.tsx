import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";
import { ContactsPage } from "../sections/contacts/ContactsPage";
import { DealsPage } from "../sections/deals/DealsPage";
import { fakeBackend, makeContact, makeDeal, show } from "../test-tools";

const names = () =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("link")[0]!.textContent);

async function showDeals() {
  fakeBackend({
    "GET /deals": [
      makeDeal({
        name: "Banners",
        stage: "Won",
        value_cents: 900,
        close_date: "2026-02-01",
        organization_name: "Copper Kettle",
      }),
      makeDeal({
        name: "awnings",
        stage: "Qualified",
        value_cents: null,
        close_date: null,
        contact_name: "Priya Nair",
      }),
      makeDeal({ name: "Chairs", stage: "New", value_cents: 10_000, close_date: "2025-12-31" }),
    ],
  });
  show(<DealsPage />);
  await screen.findByRole("table");
  return userEvent.setup();
}

test("starts sorted by name, whatever the case", async () => {
  await showDeals();
  expect(names()).toEqual(["awnings", "Banners", "Chairs"]);
  expect(screen.getByRole("columnheader", { name: /Name/ })).toHaveAttribute("aria-sort", "ascending");
});

test("sorts by meaning, with empty values last both ways", async () => {
  const user = await showDeals();
  const expected = {
    Stage: [
      ["Chairs", "awnings", "Banners"],
      ["Banners", "awnings", "Chairs"],
    ],
    Value: [
      ["Banners", "Chairs", "awnings"],
      ["Chairs", "Banners", "awnings"],
    ],
    "Close date": [
      ["Chairs", "Banners", "awnings"],
      ["Banners", "Chairs", "awnings"],
    ],
  };
  for (const [heading, [up, down]] of Object.entries(expected)) {
    await user.click(screen.getByRole("button", { name: heading }));
    expect(names()).toEqual(up);
    await user.click(screen.getByRole("button", { name: heading }));
    expect(names()).toEqual(down);
  }
});

test("search ignores case and finds linked names", async () => {
  const user = await showDeals();
  const search = screen.getByRole("searchbox");
  for (const [typed, found] of [
    ["CHAIR", "Chairs"],
    ["copper", "Banners"],
    ["nair priya", "awnings"],
  ] as const) {
    await user.clear(search);
    await user.type(search, typed);
    expect(names()).toEqual([found]);
  }
  await user.type(search, "zzz");
  expect(screen.getByText(/Nothing matches/)).toBeInTheDocument();
});

test("a search with no matches keeps the sorting", async () => {
  const user = await showDeals();
  await user.click(screen.getByRole("button", { name: "Value" }));
  await user.type(screen.getByRole("searchbox"), "zzz");
  expect(screen.getByText(/Nothing matches/)).toBeInTheDocument();
  await user.clear(screen.getByRole("searchbox"));
  expect(names()).toEqual(["Banners", "Chairs", "awnings"]);
  expect(screen.getByRole("columnheader", { name: /Value/ })).toHaveAttribute("aria-sort", "ascending");
});

test("the status filter works together with the search", async () => {
  fakeBackend({
    "GET /contacts": [
      makeContact({ name: "Ann Lead" }),
      makeContact({ name: "Ann Customer", status: "Customer" }),
      makeContact({ name: "Bob", status: "Customer" }),
    ],
  });
  show(<ContactsPage />);
  await screen.findByRole("table");
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Customer" }));
  expect(names()).toEqual(["Ann Customer", "Bob"]);
  await user.type(screen.getByRole("searchbox"), "ann");
  expect(names()).toEqual(["Ann Customer"]);
  await user.click(screen.getByRole("button", { name: "All" }));
  expect(names()).toEqual(["Ann Customer", "Ann Lead"]);
});
