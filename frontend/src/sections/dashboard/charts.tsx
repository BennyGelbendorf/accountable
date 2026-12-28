import type { ReactNode } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Dashboard } from "../../api/types";
import { fullMonth, monthName, plural, shortUsd, usd } from "../../shared/format";
import { Panel } from "../../shared/Panel";
import { Numbers } from "../../shared/Numbers";
import { TIP } from "./Tip";

type Month = Dashboard["months"][number];

const HEIGHT = 240;
const TICK = { fontFamily: "var(--font-mono)", fontSize: 12, fill: "var(--color-soft)" };
const AXIS = { axisLine: false, tickLine: false, tick: TICK };
const X_AXIS = { ...AXIS, height: 26, tickMargin: 6, interval: 0 } as const;
const Y_AXIS = { ...AXIS, tickMargin: 4, tickCount: 4 };
const GRID = <CartesianGrid vertical={false} stroke="var(--color-field)" />;

const tip =
  (say: (month: Month) => string) =>
  ({ active, payload }: { active?: boolean; payload?: readonly { payload?: Month }[] }) => {
    const month = payload?.[0]?.payload;
    return active && month ? (
      <div className={TIP}>
        <span className="num">{fullMonth(month.month)}</span>: <Numbers text={say(month)} />
      </div>
    ) : null;
  };
const revenueTip = tip((month) => `${usd(month.revenue_cents)} won`);
const countTip = tip((month) => `${plural(month.count, "deal")} won`);

/** The empty chart keeps its panel's size, so the page doesn't change shape with the first win. */
const Nothing = ({ children }: { children: ReactNode }) => (
  <p className="grid place-content-center text-center text-soft" style={{ height: HEIGHT }}>
    {children}
  </p>
);

export function RevenueWon({ months, className }: { months: Month[]; className: string }) {
  const best = months.reduce(
    (top, month, index) => (month.revenue_cents > months[top]!.revenue_cents ? index : top),
    0,
  );
  const last = months.length - 1;
  // Only the best month and this one are written on the chart, and only the best when they would overlap:
  // its label is centered on its point, this month's ends at its point, and points are at least 53 pixels apart.
  const width = (index: number) => usd(months[index]!.revenue_cents).length * 7.8;
  const labelled = width(best) / 2 + width(last) + 8 > (last - best) * 53 ? [best] : [best, last];

  return (
    <Panel title="Revenue won" className={className}>
      {months.some((month) => month.revenue_cents) ? (
        <ResponsiveContainer width="100%" height={HEIGHT}>
          <LineChart
            data={months}
            style={{ overflow: "visible" }}
            margin={{ top: 26, right: 14, bottom: 0, left: 0 }}
            title="Revenue won in each of the last 12 months"
          >
            {GRID}
            <XAxis dataKey="month" tickFormatter={monthName} {...X_AXIS} />
            <YAxis tickFormatter={shortUsd} width={44} {...Y_AXIS} />
            <Tooltip
              content={revenueTip}
              cursor={{ stroke: "var(--color-field)", strokeWidth: 2 }}
              isAnimationActive={false}
            />
            <Line
              dataKey="revenue_cents"
              type="linear"
              stroke="var(--color-cerulean)"
              strokeWidth={2.5}
              isAnimationActive={false}
              dot={{ r: 4.5, fill: "var(--color-cerulean)", stroke: "var(--color-panel)", strokeWidth: 2 }}
              activeDot={{ r: 6.5, fill: "var(--color-cerulean)", stroke: "var(--color-panel)", strokeWidth: 2 }}
            >
              <LabelList
                dataKey="revenue_cents"
                content={({ x, y, index, value }) =>
                  labelled.includes(index!) ? (
                    <text
                      x={Number(x)}
                      y={Number(y) - 12}
                      textAnchor={index === last ? "end" : "middle"}
                      fontFamily="var(--font-mono)"
                      fontSize={13}
                      fontWeight={600}
                      fill="var(--color-ink)"
                    >
                      {usd(Number(value))}
                    </text>
                  ) : null
                }
              />
            </Line>
          </LineChart>
        </ResponsiveContainer>
      ) : (
        <Nothing>No revenue won in the last 12 months.</Nothing>
      )}
    </Panel>
  );
}

export function DealsWon({ months, className }: { months: Month[]; className: string }) {
  return (
    <Panel title="Deals won" className={className}>
      {months.some((month) => month.count) ? (
        <ResponsiveContainer width="100%" height={HEIGHT}>
          <BarChart
            data={months}
            barCategoryGap="20%"
            margin={{ top: 14, right: 0, bottom: 0, left: 0 }}
            title="Deals won in each of the last 12 months"
          >
            {GRID}
            {/* One letter for each month: the panel is narrow, and the tooltip has the full name. */}
            <XAxis dataKey="month" tickFormatter={(month: string) => monthName(month)[0]!} {...X_AXIS} />
            <YAxis allowDecimals={false} width={24} {...Y_AXIS} />
            <Tooltip
              content={countTip}
              cursor={{ fill: "var(--color-page)", stroke: "none" }}
              isAnimationActive={false}
            />
            <Bar dataKey="count" fill="var(--color-green)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      ) : (
        <Nothing>No deals won in the last 12 months.</Nothing>
      )}
    </Panel>
  );
}
