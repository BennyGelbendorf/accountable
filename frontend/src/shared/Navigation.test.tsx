import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";
import { fakeBackend, show } from "../test-tools";
import { ClearSampleData } from "./ClearSampleData";
import { Navigation } from "./Navigation";

const counts = { organizations: 25, contacts: 1, deals: 0, activities: 150, total: 176, own_activities_lost: 0 };
const navigation = (
  <Navigation>
    <ClearSampleData />
  </Navigation>
);

test("lists the five sections and marks the current one", () => {
  show(<Navigation />, "/deals/3");
  expect(screen.getAllByRole("link").map((a) => a.textContent)).toEqual([
    "Dashboard",
    "Organizations",
    "Contacts",
    "Deals",
    "Pipeline",
  ]);
  expect(screen.getByRole("link", { current: "page" })).toHaveTextContent("Deals");
});

test("clearing the sample data is offered only while some remains", async () => {
  let total = 0;
  fakeBackend({ "GET /sample-data": () => ({ body: { ...counts, total } }) });
  const { unmount } = show(navigation);
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(screen.queryByRole("button", { name: "Clear sample data" })).not.toBeInTheDocument();
  unmount();
  total = 176;
  show(navigation);
  expect(await screen.findByRole("button", { name: "Clear sample data" })).toBeInTheDocument();
});

test("the confirmation gives the numbers, and warns about the notes people added", async () => {
  fakeBackend({ "GET /sample-data": { ...counts, own_activities_lost: 2 } });
  show(navigation);
  await userEvent.click(await screen.findByRole("button", { name: "Clear sample data" }));
  expect(screen.getByRole("alertdialog")).toHaveTextContent(
    "the 25 organizations, 1 contact and 150 activities that came with Accountable",
  );
  expect(screen.getByRole("alertdialog")).toHaveTextContent(
    "2 activities people logged on sample records will be deleted too.",
  );
  expect(screen.getByRole("alertdialog")).toHaveTextContent("It clears them for the whole team.");
});
