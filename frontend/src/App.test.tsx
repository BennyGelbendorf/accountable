import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { App } from "./App";
import { emptyDashboard, fakeBackend, show } from "./test-tools";

const noSampleData = { organizations: 0, contacts: 0, deals: 0, activities: 0, total: 0, own_activities_lost: 0 };

beforeEach(() => {
  vi.stubGlobal("scrollTo", vi.fn());
  fakeBackend({
    "GET /dashboard": emptyDashboard,
    "GET /organizations": [],
    "GET /contacts": [],
    "GET /deals": [],
    "GET /sample-data": noSampleData,
    "GET /deals/99": () => ({ status: 404, body: { message: "This deal no longer exists" } }),
  });
});

test.each([
  ["/organizations", "Organizations"],
  ["/contacts", "Contacts"],
  ["/deals", "Deals"],
  ["/pipeline", "Pipeline"],
  ["/nowhere", "We can't find that page"],
  ["/deals/99", "We can't find that deal"],
])("%s opens its own page", async (address, heading) => {
  show(<App />, address);
  expect(await screen.findByRole("heading", { level: 1, name: heading })).toBeInTheDocument();
});

test("the dashboard is the landing page", async () => {
  show(<App />);
  expect(await screen.findByText("No open deals")).toBeInTheDocument();
});

test("a new page opens at its top", async () => {
  show(<App />);
  expect(window.scrollTo).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole("link", { name: "Contacts" }));
  await waitFor(() => expect(window.scrollTo).toHaveBeenCalledWith(0, 0));
});
