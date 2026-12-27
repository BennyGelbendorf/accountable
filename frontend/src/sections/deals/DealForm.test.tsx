import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import type { Deal } from "../../api/types";
import { isoDate } from "../../shared/format";
import { fakeBackend, makeContact, makeDeal, makeOrganization, show, type Sent } from "../../test-tools";
import { DealForm } from "./DealForm";
import { changeStage } from "./stages";

const acme = makeOrganization({ id: 5, name: "Acme" });
const ann = makeContact({ id: 6, name: "Ann", organization_id: 5 });
const today = isoDate();

async function open(deal?: Deal, answer?: () => { status: number; body: unknown }) {
  const onClose = vi.fn();
  const save = answer ?? (() => ({ status: 200, body: deal ?? makeDeal() }));
  const sent: Sent[] = fakeBackend({ "GET /organizations": [acme], "GET /contacts": [ann], "POST /deals": save, [`PATCH /deals/${deal?.id}`]: save });
  show(<DealForm deal={deal} onClose={onClose} />);
  await screen.findByRole("option", { name: "Acme" });
  await screen.findByRole("option", { name: "Ann" });
  const user = userEvent.setup();
  return { user, sent, onClose, field: (name: string | RegExp) => screen.getByLabelText<HTMLInputElement>(name), submit: () => user.click(screen.getByRole("button", { name: deal ? "Save changes" : "Add deal" })) };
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
  const { user, submit, field, onClose } = await open(undefined, () => ({ status: 422, body: { message: "No", fields: { contact_id: "This contact no longer exists" } } }));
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
  const { user, sent, submit, field } = await open(makeDeal({ stage: "Won", probability: 100, close_date: "2026-03-01" }));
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
  expect(changeStage("Lost", "Proposal", lost)).toEqual({ probability: 50, close_date: "2026-06-30", expected_close_date: null });
  const undated = changeStage("New", "Won", { ...start, close_date: null }, "2026-05-20");
  expect(changeStage("Won", "New", undated).close_date).toBeNull();
});
