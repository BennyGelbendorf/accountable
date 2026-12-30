import { useEffect, useRef, useState } from "react";
import type { Activity } from "../../api/types";
import { addedBy } from "../../shared/AddedBy";
import { Button } from "../../shared/Button";
import { Numbers } from "../../shared/Numbers";
import { Panel } from "../../shared/Panel";
import { buttonBeside, focusOrPage } from "../../shared/useReturnFocus";
import { DueLabel } from "../activities/DueLabel";
import { useMarkDone } from "../activities/useMarkDone";
import { ActivityLink, ContactThumbnail } from "./ActivityLink";

const FIRST = 8;

export function FollowUps({ followUps, className }: { followUps: Activity[]; className: string }) {
  const [all, setAll] = useState(false);
  const { mark, isPending } = useMarkDone();
  // The row that is done goes away, so the focus moves to the one beside it, once its button can be used again.
  const moveFocus = useRef<() => void>(undefined);
  useEffect(() => {
    if (isPending) return;
    moveFocus.current?.();
    moveFocus.current = undefined;
  }, [isPending]);
  const markDone = (activity: Activity, button: HTMLElement) => {
    const next = buttonBeside(button);
    mark(activity, true, () => {
      moveFocus.current = () => focusOrPage(next);
    });
  };
  const shown = all ? followUps : followUps.slice(0, FIRST);

  return (
    <Panel title="Follow-ups" className={className}>
      {followUps.length ? (
        <ul>
          {shown.map((activity) => (
            <li key={activity.id} className="grid grid-cols-[116px_minmax(0,1fr)_auto] items-center gap-3.5 py-[7px]">
              <DueLabel date={activity.follow_up_date!} />
              <span className="min-w-0">
                <b className="block truncate font-semibold" title={activity.description}>
                  {activity.description}
                </b>
                <small className="flex text-[13.5px] text-soft">
                  <span className="-my-1 truncate py-1">
                    <ActivityLink activity={activity} />
                    {activity.deal_id && activity.contact_name && (
                      <>
                        , <ContactThumbnail activity={activity} />
                        {activity.contact_name}
                      </>
                    )}
                  </span>
                  <span className="max-w-1/2 shrink-0 truncate whitespace-pre">, {addedBy(activity)}</span>
                </small>
              </span>
              <Button
                look="link"
                disabled={isPending}
                aria-label={`Mark done: ${activity.description}`}
                onClick={(event) => markDone(activity, event.currentTarget)}
              >
                Mark done
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-6 text-soft">
          Nothing to follow up. Give an activity a follow-up date, and it shows here until it's done.
        </p>
      )}
      {followUps.length > FIRST && (
        <Button look="link" className="mt-2.5" aria-expanded={all} onClick={() => setAll(!all)}>
          <Numbers text={all ? `Show the first ${FIRST}` : `Show all ${followUps.length}`} />
        </Button>
      )}
    </Panel>
  );
}
