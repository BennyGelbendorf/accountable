import { render } from "@testing-library/react";
import { expect, test } from "vitest";
import { added } from "../test-tools";
import { AddedBy, addedBy } from "./AddedBy";

const text = (changes: object) => render(<AddedBy record={{ ...added, ...changes }} />).container.textContent;

test("says who added a record, and who last changed it if anyone has", () => {
  expect(text({})).toBe("Added by Jane Smith on Mar 3, 2026.");
  expect(text({ last_changed_by: "Omar Reyes" })).toBe(
    "Added by Jane Smith on Mar 3, 2026. Last changed by Omar Reyes.",
  );
});

test("says when a record is sample data", () => {
  expect(text({ added_by: "Sample data", last_changed_by: "Omar Reyes" })).toBe(
    "Sample data, added on Mar 3, 2026. Last changed by Omar Reyes.",
  );
});

test("for the end of a line", () => {
  expect(addedBy(added)).toBe("added by Jane Smith");
  expect(addedBy({ ...added, added_by: "Sample data" })).toBe("sample data");
});
