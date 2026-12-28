import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { describe, expect, test } from "vitest";
import { DashboardPage } from "../sections/dashboard/DashboardPage";
import { DealsPage } from "../sections/deals/DealsPage";
import { PipelinePage } from "../sections/pipeline/PipelinePage";
import { emptyDashboard, fakeBackend, makeActivity, makeDeal, show } from "../test-tools";

const SCREENS: {
  name: string;
  page: ReactNode;
  path: string;
  empty: unknown;
  full: unknown;
  says: RegExp;
  add: string;
}[] = [
  {
    name: "table",
    page: <DealsPage />,
    path: "GET /deals",
    empty: [],
    full: [makeDeal({ name: "Desks" })],
    says: /The sales you are working on/,
    add: "Add deal",
  },
  {
    name: "board",
    page: <PipelinePage />,
    path: "GET /deals",
    empty: [],
    full: [makeDeal({ name: "Desks" })],
    says: /Your deals, stage by stage/,
    add: "Add deal",
  },
  {
    name: "dashboard",
    page: <DashboardPage />,
    path: "GET /dashboard",
    empty: emptyDashboard,
    full: { ...emptyDashboard, recent: [makeActivity({ description: "Desks" })] },
    says: /No open deals/,
    add: "Add deal",
  },
];

describe.each(SCREENS)("$name", ({ page, path, empty, full, says, add }) => {
  test("empty: says what goes there and offers to add the first one", async () => {
    fakeBackend({ [path]: empty });
    show(page);
    expect(await screen.findByText(says)).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: add }).length).toBeGreaterThan(0);
  });

  test("loading", () => {
    fakeBackend({ [path]: () => new Promise(() => {}) });
    show(page);
    expect(screen.getByText("Loading")).toBeInTheDocument();
  });

  test("failed, then loaded with Try again", async () => {
    let broken = true;
    fakeBackend({ [path]: () => (broken ? { status: 500, body: null } : { body: full }) });
    show(page);
    const retry = await screen.findByRole("button", { name: "Try again" }, { timeout: 3000 });
    expect(screen.getByRole("alert")).toHaveTextContent("Accountable isn't answering");
    broken = false;
    await userEvent.click(retry);
    expect((await screen.findAllByText("Desks")).length).toBeGreaterThan(0);
  });
});
