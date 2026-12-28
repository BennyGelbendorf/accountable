import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import { emptyDashboard, fakeBackend, makeActivity, show } from "../../test-tools";
import { DashboardPage } from "./DashboardPage";
import { comparison } from "./Headlines";
import { bandShares, funnelShapes } from "./shapes";

test("this month compared with last month", () => {
  expect(comparison(4_190_000, 2_990_000)).toBe("$12,000 more than last month");
  expect(comparison(0, 2_990_000)).toBe("$29,900 less than last month");
  expect(comparison(500, 500)).toBe("The same as last month");
});

describe("the band", () => {
  test("is shared by value", () => expect(bandShares([100, 300, 0, 600])).toEqual([10, 30, 0, 60]));
  test("is shared equally with no values", () => expect(bandShares([0, 0, 0, 0])).toEqual([25, 25, 25, 25]));
});

const stages = (values: number[], label = "Won $1") => values.map((value) => ({ value, label }));

describe("the funnel", () => {
  test("narrows from each stage to the next", () => {
    expect(funnelShapes(stages([1000, 800, 600, 500, 400]))).toEqual([
      { top: 100, bottom: 80, label: "middle" },
      { top: 80, bottom: 60, label: "middle" },
      { top: 60, bottom: 50, label: "middle" },
      { top: 50, bottom: 40, label: "middle" },
      { top: 40, bottom: 40, label: "middle" },
    ]);
  });
  test("keeps a thin line for tiny values and zeros, with the label beside it", () => {
    const [first, , , , last] = funnelShapes(stages([1_000_000, 10, 1, 0, 0]));
    expect(first).toEqual({ top: 100, bottom: 1, label: "middle" });
    expect(last).toEqual({ top: 1, bottom: 1, label: "beside" });
  });
  test("puts a label beside a stage only when it doesn't fit", () => {
    expect(funnelShapes(stages([100, 30], "Won $356,000"))[1]!.label).toBe("middle");
    expect(funnelShapes(stages([100, 30], "Negotiation $9,999,999"))[1]!.label).toBe("beside");
  });
  test("moves a label up in a stage that narrows to almost nothing", () => {
    expect(funnelShapes(stages([100, 100, 0], "Negotiation $9,999,999"))[1]!.label).toBe("top");
  });
  test("has no width to divide by when everything is zero", () => {
    for (const shape of funnelShapes(stages([0, 0, 0, 0, 0])))
      expect(shape).toEqual({ top: 1, bottom: 1, label: "beside" });
  });
});

test("follow-ups show the first 8, then all, and can be marked done", async () => {
  const followUps = Array.from({ length: 11 }, (_, index) =>
    makeActivity({ id: 100 + index, description: `Task ${index}`, follow_up_date: "2026-01-01" }),
  );
  const sent = fakeBackend({
    "GET /dashboard": { ...emptyDashboard, follow_ups: followUps, overdue_count: 11 },
    "PATCH /activities/100": followUps[0],
  });
  show(<DashboardPage />);
  const panel = within(await screen.findByRole("region", { name: "Follow-ups" }));
  expect(panel.getAllByRole("listitem")).toHaveLength(8);
  await userEvent.click(panel.getByRole("button", { name: "Show all 11" }));
  expect(panel.getAllByRole("listitem")).toHaveLength(11);
  await userEvent.click(panel.getByRole("button", { name: "Mark done: Task 0" }));
  expect(sent).toEqual([{ method: "PATCH", path: "/activities/100", body: { done: true } }]);
});

test("follow-ups and recent activity say who added them", async () => {
  const activity = makeActivity({ follow_up_date: "2026-01-01", added_by: "Omar Reyes" });
  fakeBackend({ "GET /dashboard": { ...emptyDashboard, follow_ups: [activity], recent: [activity] } });
  show(<DashboardPage />);
  for (const name of ["Follow-ups", "Recent activity"]) {
    const [item] = within(await screen.findByRole("region", { name })).getAllByRole("listitem");
    expect(item).toHaveTextContent(", added by Omar Reyes");
  }
});

test("with no data, every panel says so", async () => {
  fakeBackend({ "GET /dashboard": emptyDashboard });
  show(<DashboardPage />);
  for (const text of [
    "No open deals",
    "No revenue won in the last 12 months.",
    "No deals won in the last 12 months.",
    /Nothing to follow up/,
    /Nothing yet/,
    "Nothing has entered the pipeline yet.",
    "Nothing is overdue",
  ]) {
    expect(await screen.findByText(text)).toBeInTheDocument();
  }
});

test("with deals, the band and the funnel give each stage's figures", async () => {
  const amounts = [400_000, 300_000, 200_000, 100_000, 50_000];
  fakeBackend({
    "GET /dashboard": {
      ...emptyDashboard,
      pipeline: emptyDashboard.pipeline.map((stage, index) => ({
        ...stage,
        count: index,
        value_cents: amounts[index],
        expected_cents: 10_000,
      })),
      funnel: emptyDashboard.funnel.map(({ stage }, index) => ({ stage, value_cents: amounts[index] })),
    },
  });
  show(<DashboardPage />);
  const band = within(await screen.findByRole("region", { name: "Open pipeline by stage" }));
  expect(band.getAllByRole("link").map((link) => link.textContent)).toEqual([
    "New$4,0000 deals$100 expected",
    "Qualified$3,0001 deal$100 expected",
    "Proposal$2,0002 deals$100 expected",
    "Negotiation$1,0003 deals$100 expected",
  ]);
  const funnel = within(screen.getByRole("region", { name: "Sales funnel, last 12 months" }));
  expect(funnel.getByText("$500 of the $4,000 that entered the pipeline has been won so far.")).toBeInTheDocument();
  act(() => funnel.getByRole("button", { name: "Won $500" }).focus());
  expect(await screen.findByRole("tooltip")).toHaveTextContent("$500 reached Won");
});
