import { render } from "@testing-library/react";
import { expect, test } from "vitest";
import { Numbers } from "./Numbers";

test.each([
  ["Proposal: $1,121,100 in 5 deals, $61,900 expected", ["$1,121,100", "5", "$61,900"]],
  ["11 days overdue", ["11"]],
  ["Due today", []],
])("sets only the numbers in the font for figures: %s", (text, numbers) => {
  const { container } = render(<Numbers text={text} />);
  expect(container).toHaveTextContent(text);
  expect([...container.querySelectorAll(".num")].map((part) => part.textContent)).toEqual(numbers);
});
