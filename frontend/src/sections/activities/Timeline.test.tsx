import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";
import type { Activity } from "../../api/types";
import { fakeBackend, makeActivity, show } from "../../test-tools";
import { Timeline } from "./Timeline";

const call = makeActivity({ id: 1, type: "call", description: "Asked about price", follow_up_date: "2026-01-05" });

function open(entries: Activity[], of: "contacts" | "deals" = "contacts") {
  const sent = fakeBackend({
    [`GET /${of}/6/timeline`]: entries,
    "POST /activities": call,
    "PATCH /activities/1": call,
    "DELETE /activities/1": () => ({ status: 204, body: null }),
  });
  show(<Timeline of={of} id={6} />);
  return { sent, user: userEvent.setup() };
}

const entry = async (text: string) => {
  const row = (await screen.findByText(text)).closest("li")!;
  return within(row);
};

test("a contact's timeline says which deal an entry is on", async () => {
  open([makeActivity({ description: "Sent a quote", deal_id: 3, deal_name: "Desks" })]);
  expect((await entry("Sent a quote")).getByRole("link", { name: "Desks" })).toHaveAttribute("href", "/deals/3");
});

test("a deal's timeline doesn't repeat its own name", async () => {
  open([makeActivity({ description: "Sent a quote", deal_id: 6, deal_name: "Desks" })], "deals");
  expect((await entry("Sent a quote")).queryByRole("link")).not.toBeInTheDocument();
});

test("every entry says who added it, and the app's own say who moved the deal", async () => {
  const moved = makeActivity({ type: "stage_change", description: "Moved to Won", added_by: "Omar Reyes" });
  open([call, moved, makeActivity({ description: "Came with it", added_by: "Sample data" })]);
  expect((await entry("Asked about price")).getByText(/, added by Jane Smith$/)).toBeInTheDocument();
  expect((await entry("Moved to Won")).getByText(/, added by Omar Reyes$/)).toBeInTheDocument();
  expect((await entry("Came with it")).getByText(/, sample data$/)).toBeInTheDocument();
});

test("an entry the app wrote can't be changed", async () => {
  open([makeActivity({ type: "stage_change", description: "Moved from New to Won" })]);
  expect((await entry("Moved from New to Won")).queryByRole("button")).not.toBeInTheDocument();
});

test("a follow-up can be marked done", async () => {
  const { sent, user } = open([call]);
  const row = await entry("Asked about price");
  expect(row.getByText(/days overdue/)).toBeInTheDocument();
  await user.click(row.getByRole("button", { name: "Mark done" }));
  expect(await screen.findByText("Follow-up done")).toBeInTheDocument();
  expect(sent).toEqual([{ method: "PATCH", path: "/activities/1", body: { done: true } }]);
});

test("a follow-up that is done can be marked not done", async () => {
  const { sent, user } = open([{ ...call, done: true }]);
  const row = await entry("Asked about price");
  expect(row.getByText(/^Follow-up for .*, done$/)).toBeInTheDocument();
  await user.click(row.getByRole("button", { name: "Mark not done" }));
  expect(await screen.findByText("Follow-up not done")).toBeInTheDocument();
  expect(sent[0]!.body).toEqual({ done: false });
});

test("a follow-up that couldn't be saved says so", async () => {
  fakeBackend({
    "GET /deals/6/timeline": [call],
    "PATCH /activities/1": () => ({ status: 404, body: { message: "This activity no longer exists" } }),
  });
  show(<Timeline of="deals" id={6} />);
  await userEvent.click(await screen.findByRole("button", { name: "Mark done" }));
  expect(await screen.findByText("This activity no longer exists")).toBeInTheDocument();
});

test.each([
  ["contacts", { contact_id: 6 }],
  ["deals", { deal_id: 6 }],
] as const)("logs an activity on one of the %s", async (of, on) => {
  const { sent, user } = open([], of);
  await user.click(await screen.findByRole("button", { name: "Log activity" }));
  const form = within(screen.getByRole("dialog"));
  await user.click(form.getByRole("button", { name: "Log activity" }));
  expect(form.getByLabelText(/Description/)).toHaveAccessibleDescription("Say what happened, or what needs doing");
  await user.selectOptions(form.getByLabelText("Type"), "Email");
  await user.type(form.getByLabelText(/Description/), "Sent the contract");
  await user.click(form.getByRole("button", { name: "Log activity" }));
  expect(await screen.findByText("Email logged")).toBeInTheDocument();
  expect(sent).toEqual([
    { method: "POST", path: "/activities", body: { type: "email", description: "Sent the contract", ...on } },
  ]);
});

test("editing an activity sends the new time in UTC, and an emptied date as null", async () => {
  const { sent, user } = open([call]);
  await user.click(await screen.findByRole("button", { name: "Edit Asked about price" }));
  const time = screen.getByLabelText("When it happened");
  await user.clear(time);
  await user.type(time, "2026-02-03T09:30");
  await user.clear(screen.getByLabelText("Follow-up date"));
  await user.click(screen.getByRole("button", { name: "Save changes" }));
  expect(await screen.findByText("Activity saved")).toBeInTheDocument();
  const occurred_at = new Date("2026-02-03T09:30").toISOString();
  expect(sent[0]!.body).toEqual({ occurred_at, follow_up_date: null });
});

test("deleting an activity shows which one", async () => {
  const { sent, user } = open([call]);
  await user.click(await screen.findByRole("button", { name: "Delete Asked about price" }));
  expect(screen.getByRole("alertdialog")).toHaveTextContent("“Asked about price”Nothing else will change.");
  await user.click(screen.getByRole("button", { name: "Delete activity" }));
  await waitFor(() => expect(sent).toEqual([{ method: "DELETE", path: "/activities/1", body: undefined }]));
  expect(await screen.findByText("Activity deleted")).toBeInTheDocument();
});
