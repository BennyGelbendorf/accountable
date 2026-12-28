import { beforeEach, expect, test } from "vitest";
import type { Deal, Stage } from "../../api/types";
import { makeDeal } from "../../test-tools";
import { moveCard, openTotals, toBoard, totals, type Board } from "./board";

const TODAY = "2026-05-20";
let board: Board;
let original: string;

const card = (name: string, stage: Stage, dollars: number | null, probability: number, more: Partial<Deal> = {}) =>
  makeDeal({ name, stage, value_cents: dollars && dollars * 100, probability, ...more });

beforeEach(() => {
  board = toBoard([
    card("a", "New", 1000, 10, { close_date: "2026-05-01", is_late: true }),
    card("b", "New", null, 10),
    card("c", "New", 500, 40),
    card("x", "Proposal", 2000, 50),
    card("y", "Proposal", 4000, 50),
    card("w", "Won", 700, 100, { close_date: "2026-04-01", expected_close_date: "2026-04-15" }),
  ]);
  original = JSON.stringify(board);
});

const names = (stage: Stage, of = board) => of[stage].map((deal) => deal.name).join("");
const move = (from: [Stage, number], to: [Stage, number]) =>
  moveCard(board, { stage: from[0], index: from[1] }, { stage: to[0], index: to[1] }, TODAY);

test.each<[[Stage, number], [Stage, number], string, string, string | null]>([
  [["New", 0], ["Proposal", 0], "bc", "axy", "x"],
  [["New", 0], ["Proposal", 1], "bc", "xay", "y"],
  [["New", 0], ["Proposal", 2], "bc", "xya", null],
])("to another column: %j to %j", (from, to, left, right, before) => {
  const result = move(from, to);
  expect([names("New", result.board), names("Proposal", result.board)]).toEqual([left, right]);
  expect(result.beforeId).toBe(board.Proposal.find((deal) => deal.name === before)?.id ?? null);
});

test.each<[number, number, string, string | null]>([
  [0, 1, "bac", "c"],
  [0, 2, "bca", null],
  [2, 0, "cab", "a"],
  [2, 1, "acb", "b"],
  [1, 1, "abc", "c"],
])("within a column: %i to %i", (from, to, order, before) => {
  const result = move(["New", from], ["New", to]);
  expect(names("New", result.board)).toBe(order);
  expect(result.beforeId).toBe(board.New.find((deal) => deal.name === before)?.id ?? null);
  expect(result.board.New[to]!.probability).toBe(board.New[from]!.probability);
});

test("into an empty column", () => {
  const result = move(["New", 2], ["Lost", 0]);
  expect([names("Lost", result.board), result.beforeId]).toEqual(["c", null]);
});

test("the original stays as it was, so the card can go back", () => {
  move(["New", 0], ["Won", 0]);
  expect(JSON.stringify(board)).toBe(original);
});

test("a card takes its new stage's probability, date and late mark", () => {
  const won = move(["New", 0], ["Won", 0]).board.Won[0]!;
  expect(won).toMatchObject({
    stage: "Won",
    probability: 100,
    close_date: TODAY,
    expected_close_date: "2026-05-01",
    is_late: false,
  });
  const reopened = move(["Won", 0], ["Proposal", 0]).board.Proposal[0]!;
  expect(reopened).toMatchObject({ stage: "Proposal", probability: 50, close_date: "2026-04-15", is_late: true });
});

test("totals before and after a move, with only open deals in the board's", () => {
  expect(totals(board.New)).toEqual({ count: 3, value: 150_000, expected: 30_000 });
  expect(openTotals(board)).toEqual({ count: 5, value: 750_000, expected: 330_000 });

  const after = move(["New", 2], ["Negotiation", 0]).board;
  expect(totals(after.New)).toEqual({ count: 2, value: 100_000, expected: 10_000 });
  expect(totals(after.Negotiation)).toEqual({ count: 1, value: 50_000, expected: 37_500 });
  expect(openTotals(after)).toEqual({ count: 5, value: 750_000, expected: 347_500 });

  expect(openTotals(move(["Proposal", 1], ["Won", 0]).board)).toEqual({ count: 4, value: 350_000, expected: 130_000 });
});

test("the Won column expects its value, and the Lost column nothing", () => {
  expect(totals(board.Won)).toEqual({ count: 1, value: 70_000, expected: 70_000 });
  expect(totals(move(["Won", 0], ["Lost", 0]).board.Lost)).toEqual({ count: 1, value: 70_000, expected: 0 });
});
