import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import { expect, test } from "vitest";
import { addressOf, fakeBackend, makeContact, makeDeal, makeOrganization, show } from "../../test-tools";
import { ContactPage } from "./ContactPage";
import { ContactsPage } from "./ContactsPage";

const acme = makeOrganization({ id: 5, name: "Acme" });
const ann = makeContact({
  id: 6,
  name: "Ann",
  email: "ann@acme.example",
  phone: "(555) 010-1000",
  organization_id: 5,
  organization_name: "Acme",
});
const desks = makeDeal({ name: "Desks", stage: "Won", value_cents: 50_000, close_date: "2026-03-05" });
const kept = { contacts_kept: 0, deals_kept: 1, activities_moved: 0, activities_deleted: 2, moved_to: null };

const pages = (
  <Routes>
    <Route path="/contacts" element={<ContactsPage />} />
    <Route path="/contacts/:id" element={<ContactPage />} />
  </Routes>
);

test("a contact's page shows their details and deals", async () => {
  fakeBackend({ "GET /contacts/6": { ...ann, deals: [desks] }, "GET /contacts/6/timeline": [] });
  show(pages, "/contacts/6");
  expect(await screen.findByRole("heading", { level: 1, name: "Ann" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Acme" })).toHaveAttribute("href", "/organizations/5");
  expect(screen.getByRole("link", { name: "ann@acme.example" })).toHaveAttribute("href", "mailto:ann@acme.example");
  expect(screen.getByRole("link", { name: "(555) 010-1000" })).toHaveAttribute("href", "tel:5550101000");
  expect(screen.getByRole("region", { name: "Details" })).toHaveTextContent("Added by Jane Smith on Mar 3, 2026.");
  const deals = within(screen.getByRole("region", { name: "Deals" }));
  expect(deals.getByRole("listitem")).toHaveTextContent("Desks$500WonMar 5, 2026");
});

test("the table and the page have the contact's picture, and searching for initials finds nothing", async () => {
  const zoe = makeContact({ id: 8, name: "Zoe Quinn" });
  const pictured = { ...ann, avatar_version: "v1" };
  fakeBackend({
    "GET /contacts": [pictured, zoe],
    "GET /contacts/6": { ...pictured, deals: [] },
    "GET /contacts/6/timeline": [],
    "GET /contacts/6/thumbnail": "small",
    "GET /contacts/6/avatar": "large",
  });
  show(pages, "/contacts");
  const user = userEvent.setup();
  const [, first, second] = await screen.findAllByRole("row");
  await waitFor(() => expect(first!.querySelector("img")).toHaveAttribute("src", addressOf("small")));
  expect(within(second!).getAllByRole("cell")[0]).toHaveTextContent("ZQZoe Quinn");
  await user.type(screen.getByRole("searchbox"), "zq");
  expect(await screen.findByText(/Nothing matches/)).toBeInTheDocument();
  await user.clear(screen.getByRole("searchbox"));
  await user.click(await screen.findByRole("link", { name: "Ann" }));
  await screen.findByRole("heading", { level: 1, name: "Ann" });
  await waitFor(() => expect(document.querySelector("img")).toHaveAttribute("src", addressOf("large")));
});

test("a contact that is gone has a way back to the list", async () => {
  fakeBackend({ "GET /contacts/6": () => ({ status: 404, body: { message: "Gone" } }) });
  show(pages, "/contacts/6");
  expect(await screen.findByRole("link", { name: "Go to contacts" })).toHaveAttribute("href", "/contacts");
});

test("editing a contact sends only what changed, with emptied fields as null", async () => {
  const sent = fakeBackend({
    "GET /contacts/6": { ...ann, deals: [] },
    "GET /contacts/6/timeline": [],
    "GET /organizations": [acme],
    "PATCH /contacts/6": ann,
  });
  show(pages, "/contacts/6");
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: "Edit" }));
  await screen.findByRole("option", { name: "Acme" });
  await user.selectOptions(screen.getByLabelText("Status"), "Customer");
  await user.clear(screen.getByLabelText("Phone"));
  await user.click(screen.getByRole("button", { name: "Save changes" }));
  expect(await screen.findByText("Ann saved")).toBeInTheDocument();
  expect(sent).toEqual([{ method: "PATCH", path: "/contacts/6", body: { status: "Customer", phone: null } }]);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("a new contact needs a name, and can be given an organization", async () => {
  const sent = fakeBackend({ "GET /contacts": [], "GET /organizations": [acme], "POST /contacts": ann });
  show(pages, "/contacts");
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: "Add contact" }));
  await user.selectOptions(await screen.findByLabelText("Organization"), "Acme");
  const form = within(screen.getByRole("dialog"));
  await user.click(form.getByRole("button", { name: "Add contact" }));
  expect(form.getByLabelText(/Name/)).toHaveAccessibleDescription("Enter a name");
  await user.type(form.getByLabelText(/Name/), "Ann");
  await user.click(form.getByRole("button", { name: "Add contact" }));
  expect(await screen.findByText("Ann added")).toBeInTheDocument();
  expect(sent).toEqual([{ method: "POST", path: "/contacts", body: { name: "Ann", organization_id: 5 } }]);
});

test("deleting a contact says what goes with it, then returns to the list", async () => {
  const sent = fakeBackend({
    "GET /contacts": [],
    "GET /contacts/6": { ...ann, deals: [desks] },
    "GET /contacts/6/timeline": [],
    "GET /contacts/6/delete-impact": kept,
    "DELETE /contacts/6": () => ({ status: 204, body: null }),
  });
  show(pages, "/contacts/6");
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: "Delete" }));
  const question = within(screen.getByRole("alertdialog"));
  expect(await question.findByText("Their 1 deal will be kept, without a main contact.")).toBeInTheDocument();
  expect(question.getByText("2 activities logged on this contact will be deleted.")).toBeInTheDocument();
  await user.click(question.getByRole("button", { name: "Delete contact" }));
  expect(await screen.findByRole("heading", { level: 1, name: "Contacts" })).toBeInTheDocument();
  expect(sent).toEqual([{ method: "DELETE", path: "/contacts/6", body: undefined }]);
});

test("a delete that fails keeps the question open with the reason", async () => {
  fakeBackend({
    "GET /contacts": [ann],
    "GET /contacts/6/delete-impact": kept,
    "DELETE /contacts/6": () => ({ status: 500, body: null }),
  });
  show(pages, "/contacts");
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: "Delete Ann" }));
  const confirm = screen.getByRole("button", { name: "Delete contact" });
  await waitFor(() => expect(confirm).toBeEnabled());
  await user.click(confirm);
  expect(await screen.findByRole("alert")).toHaveTextContent("Accountable isn't answering");
  await user.click(screen.getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
});
