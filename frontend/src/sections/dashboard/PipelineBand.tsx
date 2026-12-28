import { Link } from "react-router";
import type { Dashboard } from "../../api/types";
import { plural, usd } from "../../shared/format";
import { Numbers } from "../../shared/Numbers";
import { stageInfo } from "../deals/stages";
import { bandShares } from "./shapes";
import { Tip } from "./Tip";

/** The four open stages, each as wide as its value, but never too narrow to read. */
export function PipelineBand({ pipeline }: { pipeline: Dashboard["pipeline"] }) {
  const shares = bandShares(pipeline.map((stage) => stage.value_cents));
  return (
    <section aria-label="Open pipeline by stage" className="flex gap-[3px]">
      {pipeline.map(({ stage, count, value_cents, expected_cents }, index) => {
        const { fill, text } = stageInfo(stage);
        const corners = index === 0 ? "rounded-l-[18px]" : index === pipeline.length - 1 ? "rounded-r-[18px]" : "";
        return (
          <Tip
            key={stage}
            text={`${stage}: ${usd(value_cents)} in ${plural(count, "deal")}, ${usd(expected_cents)} expected`}
          >
            <Link to="/pipeline" className="min-w-[178px] rounded-[18px]" style={{ flex: `${shares[index]} 0 0` }}>
              <div
                className={`flex h-[118px] flex-col justify-between px-4 py-3.5 text-[19px] font-bold tracking-[-0.02em] ${corners} ${text}`}
                style={{ background: fill }}
              >
                <span>{stage}</span>
                <span className="num text-[23px] tracking-[-0.05em]">{usd(value_cents)}</span>
              </div>
              <small className="block pt-2 pl-4 text-[13.5px] text-soft">
                <Numbers text={plural(count, "deal")} />
                <br />
                <span className="num">{usd(expected_cents)}</span> expected
              </small>
            </Link>
          </Tip>
        );
      })}
    </section>
  );
}
