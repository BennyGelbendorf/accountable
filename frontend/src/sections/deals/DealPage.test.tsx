import { screen, waitFor } from "@testing-library/react";
import { Route, Routes } from "react-router";
import { expect, test } from "vitest";
import { addressOf, fakeBackend, makeDeal, show } from "../../test-tools";
import { DealPage } from "./DealPage";

test("a deal's page shows its details, and who added and last changed it", async () => {
  const contact = { contact_id: 6, contact_name: "Ann Lee", contact_avatar_version: "v1" };
  const deal = makeDeal({
    ...{ id: 3, value_cents: 50_000, close_date: "2026-03-05", last_changed_by: "Omar Reyes" },
    ...contact,
  });
  fakeBackend({ "GET /deals/3": deal, "GET /deals/3/timeline": [], "GET /contacts/6/thumbnail": "Ann's picture" });
  show(
    <Routes>
      <Route path="/deals/:id" element={<DealPage />} />
    </Routes>,
    "/deals/3",
  );
  const details = await screen.findByRole("region", { name: "Details" });
  expect(details).toHaveTextContent("$500");
  expect(details).toHaveTextContent("Expected close dateMar 5, 2026");
  expect(details).toHaveTextContent("Added by Jane Smith on Mar 3, 2026. Last changed by Omar Reyes.");
  expect(screen.getByRole("link", { name: "Ann Lee" })).toHaveAttribute("href", "/contacts/6");
  await waitFor(() => expect(details.querySelector("img")).toHaveAttribute("src", addressOf("Ann's picture")));
});
