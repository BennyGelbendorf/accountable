import type { Status } from "../../api/types";
import { Label } from "../../shared/Label";

export const STATUSES: Status[] = ["Lead", "Qualified", "Customer"];

const FILLS: Record<Status, string> = {
  Lead: "var(--color-marigold)",
  Qualified: "var(--color-link)",
  Customer: "var(--color-green)",
};

export const StatusLabel = ({ status }: { status: Status }) => (
  <Label fill={FILLS[status]} light={status === "Qualified"}>
    {status}
  </Label>
);
