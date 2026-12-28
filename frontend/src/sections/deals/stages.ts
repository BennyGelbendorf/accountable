import stages from "../../../../shared/stages.json";
import type { Deal, Stage } from "../../api/types";
import { isoDate } from "../../shared/format";

type Look = {
  fill: string;
  /** For a small label, where white text needs a darker shade. */
  label: string;
  /** The class for text on either of them. */
  text: string;
};

const LOOKS: Record<Stage, Look> = {
  New: { fill: "var(--color-green)", label: "var(--color-green)", text: "text-midnight" },
  Qualified: { fill: "var(--color-marigold)", label: "var(--color-marigold)", text: "text-midnight" },
  Proposal: { fill: "var(--color-coral)", label: "var(--color-coral)", text: "text-midnight" },
  Negotiation: { fill: "var(--color-cerulean)", label: "var(--color-link-fill)", text: "text-white" },
  Won: { fill: "var(--color-ink)", label: "var(--color-ink)", text: "text-on-ink" },
  Lost: { fill: "var(--color-lost)", label: "var(--color-lost)", text: "text-white" },
};

export type StageInfo = { name: Stage; probability: number; open: boolean } & Look;

/** In pipeline order. The names and probabilities are shared with the backend. */
export const STAGES = stages.map((stage) => ({ ...stage, ...LOOKS[stage.name as Stage] })) as StageInfo[];

export const stageInfo = (name: Stage) => STAGES.find((stage) => stage.name === name)!;
export const stageOrder = (name: Stage) => STAGES.findIndex((stage) => stage.name === name);
export const isOpen = (name: Stage) => stageInfo(name).open;

export type FollowsStage = { probability: number; close_date: string | null; expected_close_date: string | null };

/** What changes with a deal's stage, shown at once. The backend has the same rules and the last word. */
export function changeStage(before: Stage, after: Stage, values: FollowsStage, today = isoDate()): FollowsStage {
  if (before === after) return values;
  const { probability, open } = stageInfo(after);
  if (!open)
    return {
      probability,
      close_date: today,
      expected_close_date: isOpen(before) ? values.close_date : values.expected_close_date,
    };
  if (isOpen(before)) return { ...values, probability };
  return { probability, close_date: values.expected_close_date, expected_close_date: null };
}

export const isLate = (deal: Pick<Deal, "stage" | "close_date">, today = isoDate()) =>
  isOpen(deal.stage) && deal.close_date !== null && deal.close_date < today;
