import { useState } from "react";
import type { Activity } from "../../api/types";
import { Button } from "../../shared/Button";
import { Panel } from "../../shared/Panel";
import { DueLabel } from "../activities/DueLabel";
import { useMarkDone } from "../activities/useMarkDone";
import { ActivityLink } from "./ActivityLink";

const FIRST = 8;

export function FollowUps({ followUps, className }: { followUps: Activity[]; className: string }) {
  const [all, setAll] = useState(false);
  const { mark, isPending } = useMarkDone();
  const shown = all ? followUps : followUps.slice(0, FIRST);

  return (
    <Panel title="Follow-ups" className={className}>
      {followUps.length ? (
        <ul>
          {shown.map((activity) => (
            <li key={activity.id} className="grid grid-cols-[116px_minmax(0,1fr)_auto] items-center gap-3.5 py-[7px]">
              <DueLabel date={activity.follow_up_date!} />
              <span className="min-w-0">
                <b className="block truncate font-semibold" title={activity.description}>{activity.description}</b>
                <small className="block truncate text-[13.5px] text-soft">
                  <ActivityLink activity={activity} />
                  {activity.deal_id && activity.contact_name && `, ${activity.contact_name}`}
                </small>
              </span>
              <Button look="link" disabled={isPending} aria-label={`Mark done: ${activity.description}`} onClick={() => mark(activity, true)}>Mark done</Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-6 text-soft">Nothing to follow up. Give an activity a follow-up date, and it shows here until it's done.</p>
      )}
      {followUps.length > FIRST && <Button look="link" className="mt-2.5" aria-expanded={all} onClick={() => setAll(!all)}>{all ? `Show the first ${FIRST}` : `Show all ${followUps.length}`}</Button>}
    </Panel>
  );
}
