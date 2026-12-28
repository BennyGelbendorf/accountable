import { act, renderHook, screen, waitFor, within } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { expect, test } from "vitest";
import { createQueryClient } from "../../api/queries";
import { MessageProvider } from "../../shared/messages";
import { fakeBackend, makeDeal, show } from "../../test-tools";
import { PipelinePage } from "./PipelinePage";
import { useBoard } from "./useBoard";

const desks = makeDeal({ id: 1, name: "Desks", value_cents: 100_000, probability: 10 });
const chairs = makeDeal({
  id: 2,
  name: "Chairs",
  stage: "Proposal",
  probability: 50,
  close_date: "2026-01-05",
  is_late: true,
  organization_name: "Acme",
});

test("a card opens its deal, and shows its details", async () => {
  fakeBackend({ "GET /deals": [desks, chairs] });
  show(<PipelinePage />);
  const card = within(await screen.findByRole("group", { name: "Chairs" }));
  expect(card.getByRole("link", { name: "Chairs" })).toHaveAttribute("href", "/deals/2");
  for (const text of ["No value", "Acme", "Late", "50%"]) expect(card.getByText(text)).toBeInTheDocument();
  expect(within(screen.getByRole("group", { name: "Desks" })).getByText("No organization")).toBeInTheDocument();
  expect(screen.getByTestId("Open value")).toHaveTextContent("$1,000");
});

test("a column's Add button starts the deal at its stage", async () => {
  fakeBackend({ "GET /deals": [desks], "GET /organizations": [], "GET /contacts": [] });
  show(<PipelinePage />);
  await userEvent.click(await screen.findByRole("button", { name: "Add deal to Negotiation" }));
  expect(screen.getByLabelText("Stage")).toHaveValue("Negotiation");
  expect(screen.getByLabelText(/Probability/)).toHaveValue("75");
});

function renderBoard(answer: () => { status?: number; body: unknown }) {
  const sent = fakeBackend({ "GET /deals": [desks, chairs], "POST /deals/1/move": answer });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={createQueryClient()}>
      <MessageProvider>{children}</MessageProvider>
    </QueryClientProvider>
  );
  return { sent, ...renderHook(useBoard, { wrapper }) };
}

test("a card moves at once, and is saved before the one it was dropped on", async () => {
  const { sent, result } = renderBoard(() => ({ body: desks }));
  await waitFor(() => expect(result.current.board).toBeDefined());
  act(() => result.current.move({ stage: "New", index: 0 }, { stage: "Proposal", index: 0 }));
  expect(result.current.board!.Proposal.map(({ name }) => name)).toEqual(["Desks", "Chairs"]);
  await waitFor(() => expect(sent).toHaveLength(1));
  expect(sent[0]).toEqual({ method: "POST", path: "/deals/1/move", body: { stage: "Proposal", before_deal_id: 2 } });
});

test("a card goes back when saving it fails, with a message", async () => {
  const { result } = renderBoard(() => ({ status: 409, body: { message: "The board has changed." } }));
  await waitFor(() => expect(result.current.board).toBeDefined());
  act(() => result.current.move({ stage: "New", index: 0 }, { stage: "Proposal", index: 0 }));
  expect(await screen.findByText("The deal wasn't moved. The board has changed.")).toBeInTheDocument();
  await waitFor(() => expect(result.current.board!.New.map(({ name }) => name)).toEqual(["Desks"]));
});
