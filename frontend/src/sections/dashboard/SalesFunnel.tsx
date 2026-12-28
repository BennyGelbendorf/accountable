import type { Dashboard } from "../../api/types";
import { usd } from "../../shared/format";
import { Panel } from "../../shared/Panel";
import { stageInfo } from "../deals/stages";
import { funnelShapes } from "./shapes";
import { Tip } from "./Tip";

const LABEL = {
  middle: "inset-x-0 items-center justify-center",
  top: "inset-x-0 items-start justify-center pt-1",
  beside: "items-center pl-3.5 text-[16px]",
};

export function SalesFunnel({ funnel, className }: { funnel: Dashboard["funnel"]; className: string }) {
  const entered = funnel[0]!.value_cents;
  const won = funnel.at(-1)!.value_cents;
  const shapes = funnelShapes(
    funnel.map(({ stage, value_cents }) => ({ value: value_cents, label: `${stage} ${usd(value_cents)}` })),
  );

  return (
    <Panel title="Sales funnel, last 12 months" className={className}>
      <div className="grid grid-cols-[1fr_2.4fr] gap-10">
        <p className="font-serif text-[29px] leading-[1.15]">
          {entered
            ? `${usd(won)} of the ${usd(entered)} that entered the pipeline has been won so far.`
            : "Nothing has entered the pipeline yet."}
        </p>
        {entered > 0 && (
          <ol className="-mt-9 grid gap-[3px]">
            {funnel.map(({ stage, value_cents }, index) => {
              const { fill, light } = stageInfo(stage);
              const { top, bottom, label } = shapes[index]!;
              const [t, b] = [50 - top / 2, 50 - bottom / 2];
              const beside = label === "beside";
              return (
                <li key={stage}>
                  <Tip text={`${usd(value_cents)} reached ${stage}`}>
                    <button
                      type="button"
                      className="relative block h-14 w-full cursor-default rounded text-[19px] font-bold tracking-[-0.02em]"
                    >
                      <span
                        className="absolute inset-0"
                        style={{
                          background: fill,
                          clipPath: `polygon(${t}% 0, ${100 - t}% 0, ${100 - b}% 100%, ${b}% 100%)`,
                        }}
                      />
                      <span
                        className={`absolute inset-y-0 flex gap-3 whitespace-nowrap ${LABEL[label]} ${beside && top - bottom > 10 ? "items-end! pb-1" : ""} ${light && !beside ? "text-white" : ""}`}
                        style={beside ? { left: `${50 + (top + bottom) / 4}%` } : undefined}
                      >
                        {stage} <span className="num tracking-[-0.05em]">{usd(value_cents)}</span>
                      </span>
                    </button>
                  </Tip>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </Panel>
  );
}
