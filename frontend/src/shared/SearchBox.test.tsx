import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useLocation } from "react-router";
import { expect, test } from "vitest";
import type { Found, SearchResults } from "../api/types";
import { fakeBackend, show } from "../test-tools";
import { SearchBox } from "./SearchBox";

const Address = () => <output>{useLocation().pathname}</output>;
const group = (results: Found[], total = results.length) => ({ total, results });
const answer = (values: Partial<SearchResults>) => ({
  organizations: group([]),
  contacts: group([]),
  deals: group([]),
  ...values,
});
const acme = answer({
  organizations: group([{ id: 1, name: "Acme" }], 13),
  contacts: group([{ id: 2, name: "Ann Acmeson", organization_name: "Bolt", avatar_version: null }]),
  deals: group([{ id: 3, name: "Acme desks", organization_name: "Acme", stage: "Won" }]),
});

const box = () => screen.getByRole("combobox");
const options = () => screen.queryAllByRole("option").map((option) => option.textContent);
const chosen = () => screen.getByRole("option", { selected: true });

function open(answers: Record<string, unknown>) {
  fakeBackend(Object.fromEntries(Object.entries(answers).map(([text, body]) => [`GET /search?q=${text}`, body])));
  show(
    <>
      <SearchBox />
      <Address />
    </>,
  );
  return userEvent.setup();
}

test("shows the results in groups, with what tells them apart and how many more there are", async () => {
  const user = open({ acme });
  await user.type(box(), "acme");
  await waitFor(() => expect(options()).toEqual(["Acme", "AAAnn AcmesonBolt", "Acme desksAcmeWon"]));
  expect(screen.getAllByRole("group").map((part) => part.getAttribute("aria-labelledby"))).toHaveLength(3);
  const [organizations, contacts] = screen.getAllByRole("group");
  expect(within(organizations!).getByText(/more/)).toHaveTextContent("12 more");
  expect(contacts).not.toHaveTextContent("more");
});

test("only a contact has a picture or initials", async () => {
  const user = open({ acme });
  await user.type(box(), "acme");
  const all = await screen.findAllByRole("option");
  expect(all.map((option) => option.querySelector("[aria-hidden]")?.textContent)).toEqual([undefined, "AA", undefined]);
  expect(all[1]).toHaveAccessibleName(/^Ann Acmeson/);
});

test("the arrow keys move through every group, and Enter opens the highlighted result", async () => {
  const user = open({ acme });
  await user.type(box(), "acme");
  await screen.findAllByRole("option");
  expect(chosen()).toHaveTextContent("Acme");
  expect(box()).toHaveAttribute("aria-activedescendant", chosen().id);
  await user.keyboard("{ArrowUp}");
  expect(chosen()).toHaveTextContent("Acme desks");
  await user.keyboard("{ArrowDown}{ArrowDown}{Enter}");
  expect(screen.getByRole("status")).toHaveTextContent("/contacts/2");
  expect(box()).toHaveValue("");
  expect(box()).toHaveAttribute("aria-expanded", "false");
});

test("a click opens a result", async () => {
  const user = open({ acme });
  await user.type(box(), "acme");
  await user.click(await screen.findByRole("option", { name: /Acme desks/ }));
  expect(screen.getByRole("status")).toHaveTextContent("/deals/3");
  expect(options()).toEqual([]);
});

test("Escape closes the list and keeps the text, and so does leaving the box", async () => {
  const user = open({ acme });
  await user.type(box(), "acme");
  await screen.findAllByRole("option");
  await user.keyboard("{Escape}");
  expect(options()).toEqual([]);
  expect(box()).toHaveValue("acme");
  await user.keyboard("{ArrowDown}");
  expect(options()).toHaveLength(3);
  await user.click(document.body);
  expect(options()).toEqual([]);
});

test("says so when nothing is found", async () => {
  const user = open({ acmee: answer({}) });
  await user.type(box(), "acmee ");
  expect(await screen.findByText("Nothing called acmee")).toBeInTheDocument();
});

test("says so when the search fails", async () => {
  const user = open({ a: () => ({ status: 422, body: { message: "Out of order." } }) });
  await user.type(box(), "a");
  expect(await screen.findByText("The search didn't work. Out of order.")).toBeInTheDocument();
});

test("a late answer to earlier text is never shown", async () => {
  let finish: (answer: { body: unknown }) => void = () => {};
  const late = new Promise<{ body: unknown }>((resolve) => (finish = resolve));
  const bolt = answer({ contacts: group([{ id: 9, name: "Bo Bolt", organization_name: null, avatar_version: null }]) });
  const user = open({ ac: () => late, bo: bolt });
  await user.type(box(), "ac");
  await new Promise((resolve) => setTimeout(resolve, 200)); // it has been asked for
  await user.clear(box());
  await user.type(box(), "bo");
  await waitFor(() => expect(options()).toEqual(["BBBo Bolt"]));
  finish({ body: acme });
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(options()).toEqual(["BBBo Bolt"]);
});

test("while waiting, only what still fits the text can be opened", async () => {
  const user = open({ acme, "acme%20desks": () => new Promise(() => {}) });
  await user.type(box(), "acme");
  await screen.findAllByRole("option");
  await user.type(box(), " desks");
  expect(options()).toEqual(["Acme desksAcmeWon"]);
  await user.type(box(), "x{Enter}");
  expect(screen.getByText("Searching")).toBeInTheDocument();
  expect(screen.getAllByRole("status")[1]).toHaveTextContent(/^\/$/);
});
