import { Tooltip } from "radix-ui";
import { useState } from "react";
import { useDashboard } from "../../api/queries";
import type { Dashboard } from "../../api/types";
import { Button } from "../../shared/Button";
import { Block, EmptyState, Loaded } from "../../shared/states";
import { DealForm } from "../deals/DealForm";
import { DealsWon, RevenueWon } from "./charts";
import { FollowUps } from "./FollowUps";
import { Headlines } from "./Headlines";
import { PipelineBand } from "./PipelineBand";
import { RecentActivity } from "./RecentActivity";
import { SalesFunnel } from "./SalesFunnel";

export function DashboardPage() {
  return (
    <Loaded query={useDashboard()} placeholder={<Placeholder />}>
      {(data) => <Content data={data} />}
    </Loaded>
  );
}

function Content({ data }: { data: Dashboard }) {
  const [adding, setAdding] = useState(false);
  const noOpenDeals = data.pipeline.every((stage) => !stage.count);
  return (
    <Tooltip.Provider delayDuration={100}>
      <Headlines data={data} />
      {noOpenDeals ? (
        <div className="rounded-[18px] bg-panel">
          <EmptyState
            title="No open deals"
            text="Add a deal to see what's in your pipeline, and how much of it to expect."
            action={
              <Button look="primary" onClick={() => setAdding(true)}>
                Add deal
              </Button>
            }
          />
        </div>
      ) : (
        <PipelineBand pipeline={data.pipeline} />
      )}
      <div className="mt-6 grid grid-cols-12 gap-3.5">
        <RevenueWon months={data.months} className="col-span-8" />
        <DealsWon months={data.months} className="col-span-4" />
        <FollowUps followUps={data.follow_ups} className="col-span-7" />
        <RecentActivity activities={data.recent} className="col-span-5" />
        <SalesFunnel funnel={data.funnel} className="col-span-12" />
      </div>
      {adding && <DealForm onClose={() => setAdding(false)} />}
    </Tooltip.Provider>
  );
}

const Placeholder = () => (
  <>
    <Block className="mb-5 h-[88px] w-3/4" />
    <Block className="h-[166px] rounded-[18px]!" />
    <div className="mt-6 grid grid-cols-12 gap-3.5">
      {["col-span-8", "col-span-4", "col-span-7", "col-span-5"].map((width) => (
        <Block key={width} className={`h-80 rounded-[18px]! ${width}`} />
      ))}
    </div>
  </>
);
