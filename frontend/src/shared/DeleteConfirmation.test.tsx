import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import type { DeleteImpact } from "../api/types";
import { fakeBackend, show } from "../test-tools";
import { DeleteConfirmation, impactText, type Kind } from "./DeleteConfirmation";

const NONE: DeleteImpact = {
  contacts_kept: 0,
  deals_kept: 0,
  activities_moved: 0,
  activities_deleted: 0,
  moved_to: null,
};

test.each<[Kind, Partial<DeleteImpact>, string[]]>([
  ["organization", {}, ["It has no contacts or deals."]],
  ["organization", { contacts_kept: 1 }, ["Its 1 contact will be kept, without an organization."]],
  [
    "organization",
    { contacts_kept: 3, deals_kept: 2 },
    ["Its 3 contacts and 2 deals will be kept, without an organization."],
  ],
  ["contact", {}, ["They have no deals or activities."]],
  [
    "contact",
    { deals_kept: 1, activities_deleted: 1 },
    ["Their 1 deal will be kept, without a main contact.", "1 activity logged on this contact will be deleted."],
  ],
  [
    "contact",
    { deals_kept: 2, activities_deleted: 4 },
    ["Their 2 deals will be kept, without a main contact.", "4 activities logged on this contact will be deleted."],
  ],
  ["deal", {}, ["It has no notes, calls or emails."]],
  ["deal", { activities_moved: 1, moved_to: "Ann" }, ["Its 1 activity will move to Ann, the main contact."]],
  ["deal", { activities_moved: 3, moved_to: "Ann" }, ["Its 3 activities will move to Ann, the main contact."]],
  ["deal", { activities_deleted: 2 }, ["Its 2 activities will be deleted, because it has no main contact."]],
])("%s with %j", (kind, impact, expected) => {
  expect(impactText(kind, { ...NONE, ...impact })).toEqual(expected);
});

test("names the record, and deletes only after asking", async () => {
  const sent = fakeBackend({
    "GET /organizations/7/delete-impact": { ...NONE, contacts_kept: 2 },
    "DELETE /organizations/7": () => ({ status: 204, body: null }),
  });
  const [onClose, onDeleted] = [vi.fn(), vi.fn()];
  show(<DeleteConfirmation kind="organization" id={7} name="Acme" onClose={onClose} onDeleted={onDeleted} />);
  expect(screen.getByRole("heading")).toHaveTextContent("Delete Acme?");
  expect(await screen.findByText(/Its 2 contacts will be kept/)).toBeInTheDocument();
  expect(sent).toEqual([]);
  await userEvent.click(screen.getByRole("button", { name: "Delete organization" }));
  expect(sent).toEqual([{ method: "DELETE", path: "/organizations/7", body: undefined }]);
  expect(onDeleted).toHaveBeenCalledOnce();
});
