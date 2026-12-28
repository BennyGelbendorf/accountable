import type { Deal, Stage } from "../../api/types";
import { isoDate } from "../../shared/format";
import { changeStage, isLate, isOpen, STAGES } from "../deals/stages";

/** The deals in each column, from the top. */
export type Board = Record<Stage, Deal[]>;

/** The backend lists deals in the order of the board. */
export function toBoard(deals: Deal[]): Board {
  const board = Object.fromEntries(STAGES.map(({ name }) => [name, [] as Deal[]])) as Board;
  for (const deal of deals) board[deal.stage].push(deal);
  return board;
}

/** The board with a card in its new place, leaving the original as it was, and the deal it now comes before. */
export function moveCard(
  board: Board,
  from: { stage: Stage; index: number },
  to: { stage: Stage; index: number },
  today = isoDate(),
) {
  const card = board[from.stage][from.index]!;
  const moved = { ...card, ...changeStage(card.stage, to.stage, card, today), stage: to.stage };
  moved.is_late = isLate(moved, today);

  const next = { ...board, [from.stage]: board[from.stage].toSpliced(from.index, 1) };
  const beforeId = next[to.stage][to.index]?.id ?? null;
  next[to.stage] = next[to.stage].toSpliced(to.index, 0, moved);
  return { board: next, dealId: card.id, beforeId };
}

export type Totals = { count: number; value: number; expected: number };

/** Value times probability, to the nearest cent, exactly as the backend does it. */
const expectedCents = (deal: Deal) => Math.floor(((deal.value_cents ?? 0) * deal.probability + 50) / 100);

export const totals = (deals: Deal[]): Totals => ({
  count: deals.length,
  value: deals.reduce((sum, deal) => sum + (deal.value_cents ?? 0), 0),
  expected: deals.reduce((sum, deal) => sum + expectedCents(deal), 0),
});

/** The whole board's figures cover open deals only. */
export const openTotals = (board: Board) =>
  totals(STAGES.filter(({ name }) => isOpen(name)).flatMap(({ name }) => board[name]));
