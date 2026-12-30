import type { Activity } from "../../api/types";
import { addedBy } from "../../shared/AddedBy";
import { isoDate, shortDate } from "../../shared/format";
import { Panel } from "../../shared/Panel";
import { TYPE_NAMES } from "../activities/types";
import { ActivityLink } from "./ActivityLink";

export function RecentActivity({ activities, className }: { activities: Activity[]; className: string }) {
  return (
    <Panel title="Recent activity" className={className}>
      {activities.length ? (
        <ul>
          {activities.map((activity) => (
            <li key={activity.id} className="py-[5px] text-[14.5px] leading-[1.35]">
              <b className="block truncate font-semibold" title={activity.description}>
                {activity.description}
              </b>
              <small className="flex text-[13.5px] text-soft">
                <span className="-my-1 truncate py-1">
                  {TYPE_NAMES[activity.type]} on <ActivityLink activity={activity} />
                </span>
                <span className="max-w-2/3 shrink-0 truncate whitespace-pre">
                  , <span className="num">{shortDate(isoDate(new Date(activity.occurred_at)))}</span>,{" "}
                  {addedBy(activity)}
                </span>
              </small>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-6 text-soft">Nothing yet. Notes, calls, emails and stage changes show here.</p>
      )}
    </Panel>
  );
}
