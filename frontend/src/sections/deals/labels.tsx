import type { Stage } from "../../api/types";
import { Label } from "../../shared/Label";
import { stageInfo } from "./stages";

export function StageLabel({ stage }: { stage: Stage }) {
  const { label, text } = stageInfo(stage);
  return (
    <Label fill={label} text={text}>
      {stage}
    </Label>
  );
}

/** An open deal whose close date has passed. */
export const LateMark = () => (
  <span className="rounded-[5px] bg-alert-fill px-1.5 py-px font-sans text-xs font-[650] text-white">Late</span>
);
