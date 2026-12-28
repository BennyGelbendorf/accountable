import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import { expect, test, vi } from "vitest";
import type { Deal } from "../../api/types";
import { isoDate } from "../../shared/format";
import { fakeBackend, makeContact, makeDeal, makeOrganization, show, type Sent } from "../../test-tools";
import { DealForm } from "./DealForm";
import { DealPage } from "./DealPage";
import { changeStage } from "./stages";

const acme = makeOrganization({ id: 5, name: "Acme" });
const ann = makeContact({ id: 6, name: "Ann", organization_id: 5 });
const today = isoDate();

async function open(deal?: Deal, answer?: () => { status: number; body: unknown }) {
  const onClose = vi.fn();
  const save = answer ?? (() => ({ status: 200, body: deal ?? makeDeal() }));
  const sent: Sent[] = fakeBackend({
    "GET /organizations": [acme],
    "GET /contacts": [ann],
    "POST /deals": save,
    [`PATCH /deals/${deal?.id}`]: save,
  });
  show(<DealForm deal={deal} onClose={onClose} />);
  await screen.findByRole("option", { name: "Acme" });
  await screen.findByRole("option", { name: "Ann" });
  const user = userEvent.setup();
  return {
    user,
    sent,
    onClose,
    field: (name: string | RegExp) => screen.getByLabelText<HTMLInputElement>(name),
    submit: () => user.click(screen.getByRole("button", { name: deal ? "Save changes" : "Add deal" })),
  };
}

test("the cursor starts in the first field", async () => {
  const { field } = await open();
  expect(field(/Name/)).toHaveFocus();
});

test("a needed field left empty is marked, and nothing is sent", async () => {
  const { sent, submit, field } = await open();
  await submit();
  expect(field(/Name/)).toHaveAccessibleDescription("Enter a name");
  expect(field(/Name/)).toBeInvalid();
  expect(sent).toEqual([]);
});

test("a problem the server finds is shown beside its field", async () => {
  const { user, submit, field, onClose } = await open(undefined, () => ({
    status: 422,
    body: { message: "No", fields: { contact_id: "This contact no longer exists" } },
  }));
  await user.type(field(/Name/), "Desks");
  await submit();
  await waitFor(() => expect(field("Main contact")).toHaveAccessibleDescription("This contact no longer exists"));
  expect(onClose).not.toHaveBeenCalled();
});

test("a failure that belongs to no field is shown in the form", async () => {
  const { user, submit, field } = await open(undefined, () => ({ status: 500, body: null }));
  await user.type(field(/Name/), "Desks");
  await submit();
  expect(await screen.findByRole("alert")).toHaveTextContent("Accountable isn't answering");
});

test("a new deal needs only a name", async () => {
  const { user, sent, submit, field } = await open();
  await user.type(field(/Name/), "Desks");
  await submit();
  expect(sent).toEqual([{ method: "POST", path: "/deals", body: { name: "Desks", stage: "New", probability: 10 } }]);
});

test("only changed fields are sent", async () => {
  const deal = makeDeal({ name: "Desks", value_cents: 5000, close_date: "2026-03-01", probability: 40 });
  const { user, sent, submit, field } = await open(deal);
  await user.clear(field(/Value/));
  await user.type(field(/Value/), "1,250.50");
  await submit();
  expect(sent[0]!.body).toEqual({ value_cents: 125_050 });
});

test("choosing a contact fills an empty organization", async () => {
  const { user, sent, submit, field } = await open(makeDeal());
  await user.selectOptions(field("Main contact"), "Ann");
  expect(field("Organization")).toHaveValue("5");
  await submit();
  expect(sent[0]!.body).toEqual({ contact_id: 6, organization_id: 5 });
});

test("an organization set back to None is sent with the contact", async () => {
  const { user, sent, submit, field } = await open();
  await user.type(field(/Name/), "Desks");
  await user.selectOptions(field("Main contact"), "Ann");
  await user.selectOptions(field("Organization"), "None");
  await submit();
  expect(sent[0]!.body).toMatchObject({ contact_id: 6, organization_id: null });
});

test("a contact without an organization leaves the deal's organization alone", async () => {
  const deal = makeDeal();
  const sent = fakeBackend({
    "GET /organizations": [acme],
    "GET /contacts": [makeContact({ id: 7, name: "Bo" })],
    [`PATCH /deals/${deal.id}`]: deal,
  });
  show(<DealForm deal={deal} onClose={() => {}} />);
  await screen.findByRole("option", { name: "Bo" });
  const user = userEvent.setup();
  await user.selectOptions(screen.getByLabelText("Main contact"), "Bo");
  await user.click(screen.getByRole("button", { name: "Save changes" }));
  await waitFor(() => expect(sent).toHaveLength(1));
  expect(sent[0]!.body).toEqual({ contact_id: 7 });
});

test("an organization that was filled in follows the contact, but one that was chosen stays", async () => {
  const other = makeOrganization({ id: 8, name: "Other" });
  const people = [ann, makeContact({ id: 7, name: "Bo", organization_id: 8 }), makeContact({ id: 9, name: "Cy" })];
  fakeBackend({ "GET /organizations": [acme, other], "GET /contacts": people });
  show(<DealForm onClose={() => {}} />);
  await screen.findByRole("option", { name: "Cy" });
  const user = userEvent.setup();
  const [contact, organization] = [screen.getByLabelText("Main contact"), screen.getByLabelText("Organization")];
  for (const [name, expected] of [
    ["Ann", "Acme"],
    ["Bo", "Other"],
    ["Cy", "None"],
    ["Ann", "Acme"],
  ] as const) {
    await user.selectOptions(contact, name);
    expect(organization).toHaveDisplayValue(expected);
  }
  await user.selectOptions(organization, "Other");
  await user.selectOptions(contact, "Bo");
  await user.selectOptions(contact, "Ann");
  expect(organization).toHaveDisplayValue("Other");
});

test("a refused expected date that is no longer on screen is explained", async () => {
  const { user, submit, field } = await open(makeDeal({ stage: "Proposal" }), () => ({
    status: 422,
    body: { message: "No", fields: { expected_close_date: "Enter a date in 2000 or later" } },
  }));
  await user.selectOptions(field("Stage"), "Won");
  await submit();
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "The expected close date you typed isn't valid. Choose an open stage again to correct it.",
  );
});

test("an expected date changed before choosing Won is sent too", async () => {
  const { user, sent, submit, field } = await open(makeDeal({ stage: "Proposal", close_date: "2027-03-01" }));
  await user.clear(field("Expected close date"));
  await user.type(field("Expected close date"), "2027-04-01");
  await user.selectOptions(field("Stage"), "Won");
  await submit();
  expect(sent[0]!.body).toEqual({
    stage: "Won",
    probability: 100,
    close_date: today,
    expected_close_date: "2027-04-01",
  });
});

test("a stage changed in another window while the form is open isn't undone", async () => {
  let deal = makeDeal({ id: 900 });
  const path = "/deals/900";
  const sent = fakeBackend({
    "GET /organizations": [acme],
    "GET /contacts": [ann],
    [`GET ${path}/timeline`]: [],
    [`GET ${path}`]: () => ({ body: deal }),
    [`PATCH ${path}`]: () => ({ body: deal }),
  });
  show(
    <Routes>
      <Route path="/deals/:id" element={<DealPage />} />
    </Routes>,
    path,
  );
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: "Edit" }));
  await screen.findByRole("option", { name: "Acme" });
  deal = { ...deal, stage: "Won", probability: 100, close_date: today };
  window.dispatchEvent(new Event("focus"));
  await screen.findByText("Won", { selector: "span" }); // the page behind the form has the new stage
  await user.type(screen.getByLabelText(/Value/), "13,000");
  await user.click(screen.getByRole("button", { name: "Save changes" }));
  await waitFor(() => expect(sent).toEqual([{ method: "PATCH", path, body: { value_cents: 1_300_000 } }]));
});

test("changing the stage shows its probability and date, and sends what is shown", async () => {
  const deal = makeDeal({ stage: "Proposal", probability: 60, close_date: "2027-09-09" });
  const { user, sent, submit, field } = await open(deal);
  await user.selectOptions(field("Stage"), "Won");
  expect([field(/Probability/).value, field("Close date").value]).toEqual(["100", today]);
  expect(field(/Probability/)).toHaveAttribute("readonly");
  await user.selectOptions(field("Stage"), "Negotiation");
  expect([field(/Probability/).value, field("Expected close date").value]).toEqual(["75", "2027-09-09"]);
  await user.selectOptions(field("Stage"), "Proposal");
  expect(field(/Probability/)).toHaveValue("60");
  await user.selectOptions(field("Stage"), "Won");
  await submit();
  expect(sent[0]!.body).toEqual({ stage: "Won", probability: 100, close_date: today });
});

test("a probability typed after changing the stage is sent, even if it matches the old one", async () => {
  const { user, sent, submit, field } = await open(makeDeal({ stage: "Proposal", probability: 60 }));
  await user.selectOptions(field("Stage"), "Negotiation");
  await user.clear(field(/Probability/));
  await user.type(field(/Probability/), "60");
  await submit();
  expect(sent[0]!.body).toEqual({ stage: "Negotiation", probability: 60 });
});

test("a closed deal needs a date", async () => {
  const { user, sent, submit, field } = await open(
    makeDeal({ stage: "Won", probability: 100, close_date: "2026-03-01" }),
  );
  await user.clear(field("Close date"));
  await submit();
  expect(field("Close date")).toHaveAccessibleDescription("A won deal needs a close date");
  expect(sent).toEqual([]);
});

test("clicking outside keeps a form with changes, and closes one without", async () => {
  const { user, field, onClose } = await open();
  const outside = document.querySelector<HTMLElement>(".fixed.inset-0")!;
  await user.type(field(/Name/), "D");
  await user.click(outside);
  await user.keyboard("{Escape}");
  expect(onClose).not.toHaveBeenCalled();
  await user.clear(field(/Name/));
  await user.click(outside);
  expect(onClose).toHaveBeenCalled();
});

test("reopening restores the expected date, or leaves it empty", () => {
  const start = { probability: 10, close_date: "2026-06-30", expected_close_date: null };
  const won = changeStage("New", "Won", start, "2026-05-20");
  expect(won).toEqual({ probability: 100, close_date: "2026-05-20", expected_close_date: "2026-06-30" });
  const lost = changeStage("Won", "Lost", won, "2026-05-21");
  expect(changeStage("Lost", "Proposal", lost)).toEqual({
    probability: 50,
    close_date: "2026-06-30",
    expected_close_date: null,
  });
  const undated = changeStage("New", "Won", { ...start, close_date: null }, "2026-05-20");
  expect(changeStage("Won", "New", undated).close_date).toBeNull();
});
