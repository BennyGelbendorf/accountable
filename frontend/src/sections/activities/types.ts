import type { Activity } from "../../api/types";

export const TYPE_NAMES: Record<Activity["type"], string> = {
  note: "Note",
  call: "Call",
  email: "Email",
  stage_change: "Stage change",
};
