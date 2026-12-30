import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import { expect, test } from "vitest";
import { addressOf, fakeBackend, makeContact, makeDeal, makeOrganization, show } from "../../test-tools";
import { OrganizationPage } from "./OrganizationPage";
import { OrganizationsPage, websiteName } from "./OrganizationsPage";

const acme = makeOrganization({
  id: 5,
  name: "Acme",
  website: "https://www.acme.example/",
  open_deal_count: 2,
  open_value_cents: 1_250_000,
});

const pages = (
  <Routes>
    <Route path="/organizations" element={<OrganizationsPage />} />
    <Route path="/organizations/:id" element={<OrganizationPage />} />
  </Routes>
);

test("a website is shown without the part that every address has", () => {
  expect(websiteName("https://www.acme.example/")).toBe("acme.example");
  expect(websiteName("http://acme.example/shop")).toBe("acme.example/shop");
});

test("the table shows each organization, with a dash for what is empty", async () => {
  fakeBackend({ "GET /organizations": [acme, makeOrganization({ name: "Bolt", industry: "Tools" })] });
  show(pages, "/organizations");
  const [, first, second] = await screen.findAllByRole("row");
  expect(within(first!).getByRole("link", { name: "acme.example" })).toHaveAttribute("href", acme.website);
  expect(first).toHaveTextContent("$12,500");
  expect(within(first!).getAllByText("Empty")).toHaveLength(1);
  expect(second).toHaveTextContent("Tools");
});

test("an organization's page shows its details, contacts and deals", async () => {
  const contacts = [
    makeContact({ id: 6, name: "Ann", job_title: "Buyer", avatar_version: "v1" }),
    makeContact({ name: "Bo Lee" }),
  ];
  fakeBackend({
    "GET /organizations/5": { ...acme, contacts, deals: [makeDeal({ name: "Desks", is_late: true })] },
    "GET /contacts/6/thumbnail": "Ann's picture",
  });
  show(pages, "/organizations/5");
  expect(await screen.findByRole("heading", { level: 1, name: "Acme" })).toBeInTheDocument();
  expect(screen.getByRole("region", { name: "Details" })).toHaveTextContent("$12,500 in 2 deals");
  expect(screen.getByRole("region", { name: "Details" })).toHaveTextContent("Added by Jane Smith on Mar 3, 2026.");
  const [ann, bo] = within(screen.getByRole("region", { name: "Contacts" })).getAllByRole("listitem");
  expect(ann).toHaveTextContent("AnnBuyerLead");
  await waitFor(() => expect(ann!.querySelector("img")).toHaveAttribute("src", addressOf("Ann's picture")));
  expect(bo).toHaveTextContent("BLBo LeeLead");
  expect(within(screen.getByRole("region", { name: "Deals" })).getByRole("listitem")).toHaveTextContent("Late");
});

test("an organization with nothing linked says how to add it", async () => {
  fakeBackend({ "GET /organizations/5": { ...acme, contacts: [], deals: [] } });
  show(pages, "/organizations/5");
  expect(await screen.findByText(/No contacts yet/)).toBeInTheDocument();
  expect(screen.getByText(/No deals yet/)).toBeInTheDocument();
});

test("a new organization needs a name", async () => {
  const sent = fakeBackend({ "GET /organizations": [], "POST /organizations": acme });
  show(pages, "/organizations");
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: "Add organization" }));
  const form = within(screen.getByRole("dialog"));
  await user.type(form.getByLabelText("Website"), "acme.example");
  await user.click(form.getByRole("button", { name: "Add organization" }));
  expect(form.getByLabelText(/Name/)).toHaveAccessibleDescription("Enter a name");
  await user.type(form.getByLabelText(/Name/), "Acme");
  await user.click(form.getByRole("button", { name: "Add organization" }));
  expect(await screen.findByText("Acme added")).toBeInTheDocument();
  expect(sent).toEqual([{ method: "POST", path: "/organizations", body: { name: "Acme", website: "acme.example" } }]);
});

test("editing an organization sends only what changed", async () => {
  const sent = fakeBackend({
    "GET /organizations/5": { ...acme, contacts: [], deals: [] },
    "PATCH /organizations/5": acme,
  });
  show(pages, "/organizations/5");
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: "Edit" }));
  await user.type(screen.getByLabelText("Notes"), "Two sites");
  await user.click(screen.getByRole("button", { name: "Save changes" }));
  expect(await screen.findByText("Acme saved")).toBeInTheDocument();
  expect(sent).toEqual([{ method: "PATCH", path: "/organizations/5", body: { notes: "Two sites" } }]);
});

test("deleting an organization returns to the list", async () => {
  fakeBackend({
    "GET /organizations": [],
    "GET /organizations/5": { ...acme, contacts: [], deals: [] },
    "GET /organizations/5/delete-impact": {
      contacts_kept: 3,
      deals_kept: 1,
      activities_moved: 0,
      activities_deleted: 0,
      moved_to: null,
    },
    "DELETE /organizations/5": () => ({ status: 204, body: null }),
  });
  show(pages, "/organizations/5");
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: "Delete" }));
  expect(
    await screen.findByText("Its 3 contacts and 1 deal will be kept, without an organization."),
  ).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Delete organization" }));
  expect(await screen.findByRole("heading", { level: 1, name: "Organizations" })).toBeInTheDocument();
});
