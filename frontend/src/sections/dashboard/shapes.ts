/** The sizes of the band and the funnel, worked out apart from drawing them. */

/** How the open stages share the band. With no value at all, they share it equally. */
export function bandShares(values: number[]) {
  const total = values.reduce((sum, value) => sum + value, 0);
  return values.map((value) => (total ? (value / total) * 100 : 100 / values.length));
}

/** The width of the funnel in the narrowest window, and of what is written in it, in pixels. */
const NARROWEST = 660;
const LETTER = 11;
const SPACE_AROUND = 40;
const THINNEST = 1;

/**
 * Where a stage's name and value go: in its middle, at its top when only that is wide enough,
 * or beside it.
 */
export type FunnelShape = { top: number; bottom: number; label: "middle" | "top" | "beside" };

/** Each stage as a percentage of the width: as wide at the top as its value, narrowing to the next. */
export function funnelShapes(stages: { value: number; label: string }[]): FunnelShape[] {
  const largest = Math.max(...stages.map(({ value }) => value));
  const widths = stages.map(({ value }) => (largest ? Math.max((value / largest) * 100, THINNEST) : THINNEST));
  return stages.map(({ label }, index) => {
    const top = widths[index]!;
    const bottom = widths[index + 1] ?? top;
    // The stage narrows downward, so what counts is the width at the foot of the text.
    const fits = (foot: number) =>
      ((top + (bottom - top) * foot) * NARROWEST) / 100 >= label.length * LETTER + SPACE_AROUND;
    return { top, bottom, label: fits(0.7) ? "middle" : fits(0.5) ? "top" : "beside" };
  });
}
