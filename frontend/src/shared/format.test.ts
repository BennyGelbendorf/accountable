import { describe, expect, test } from "vitest";
import { dueText, isoDate, listOf, money, moneyInput, parseMoney, plural, shortDate, shortUsd, usd } from "./format";

test("money has cents only when there are some", () => {
  expect(usd(4_800_000)).toBe("$48,000");
  expect(usd(4_800_050)).toBe("$48,000.50");
  expect(usd(1)).toBe("$0.01");
  expect(money(0)).toBe("$0");
  expect(money(null)).toBe("No value");
});

test.each([
  ["48000", 4_800_000],
  ["48,000", 4_800_000],
  ["$48,000.5", 4_800_050],
  [" $ 1,234,567.89 ", 123_456_789],
  ["0", 0],
  [".5", 50],
  ["0.29", 29],
  ["", null],
  ["-5", undefined],
  ["4,80", undefined],
  ["1.234", undefined],
  ["ten", undefined],
  ["$", undefined],
  [".", undefined],
])("reads the amount %j", (typed, cents) => {
  expect(parseMoney(typed)).toBe(cents);
});

test("an amount put in a form reads back the same", () => {
  for (const cents of [null, 0, 5, 4_800_000, 123_456_789]) expect(parseMoney(moneyInput(cents))).toBe(cents);
});

test("short amounts for a chart's axis", () => {
  expect([0, 50_00, 2_500_00, 40_000_00, 1_200_000_00].map(shortUsd)).toEqual(["$0", "$50", "$2.5k", "$40k", "$1.2M"]);
});

test("counts and lists", () => {
  expect([plural(1, "deal"), plural(0, "deal"), plural(2, "activity"), plural(1, "activity")]).toEqual([
    "1 deal",
    "0 deals",
    "2 activities",
    "1 activity",
  ]);
  expect([listOf(["a"]), listOf(["a", "b"]), listOf(["a", "b", "c"])]).toEqual(["a", "a and b", "a, b and c"]);
});

describe("dates", () => {
  test("today is the local date just before and after midnight", () => {
    expect(isoDate(new Date(2026, 11, 31, 23, 59, 59))).toBe("2026-12-31");
    expect(isoDate(new Date(2027, 0, 1, 0, 0, 0))).toBe("2027-01-01");
  });

  test("a follow-up says how late it is", () => {
    const today = "2027-01-01";
    expect(dueText("2027-01-01", today)).toBe("Due today");
    expect(dueText("2026-12-31", today)).toBe("1 day overdue");
    expect(dueText("2026-12-30", today)).toBe("2 days overdue");
    expect(dueText("2027-01-02", today)).toBe("Jan 2");
  });

  test("the year shows when it could be mistaken", () => {
    expect(shortDate("2027-03-05", "2026-12-27")).toBe("Mar 5");
    expect(shortDate("2025-12-21", "2026-12-27")).toBe("Dec 21, 2025");
  });
});
