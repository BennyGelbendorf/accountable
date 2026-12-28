import { memo, useState } from "react";
import { Link } from "react-router";
import { useTimeline } from "../../api/queries";
import type { Activity } from "../../api/types";
import { Button } from "../../shared/Button";
import { addedBy } from "../../shared/AddedBy";
import { DeleteConfirmation } from "../../shared/DeleteConfirmation";
import { dateAndTime, shortDate } from "../../shared/format";
import { Panel } from "../../shared/Panel";
import { Block, EmptyState, Loaded } from "../../shared/states";
import { useShowRest } from "../../shared/useShowRest";
import { ActivityForm } from "./ActivityForm";
import { DueLabel } from "./DueLabel";
import { TYPE_NAMES } from "./types";
import { useMarkDone } from "./useMarkDone";

/** Everything that happened with a contact or deal, newest first. A contact's includes the entries of their deals. */
export function Timeline({ of, id }: { of: "contacts" | "deals"; id: number }) {
  const query = useTimeline(of, id);
  const [editing, setEditing] = useState<Activity | "new">();
  const [deleting, setDeleting] = useState<Activity>();
  const log = (
    <Button look="primary" onClick={() => setEditing("new")}>
      Log activity
    </Button>
  );

  return (
    <Panel title="Timeline" action={!!query.data?.length && log}>
      <Loaded
        query={query}
        placeholder={
          <div className="grid gap-5">
            {Array.from({ length: 4 }, (_, row) => (
              <Block key={row} className="h-12" />
            ))}
          </div>
        }
      >
        {(entries) =>
          entries.length ? (
            <Entries entries={entries} showDeal={of === "contacts"} onEdit={setEditing} onDelete={setDeleting} />
          ) : (
            <EmptyState
              title="Nothing logged yet"
              text="Log a note, call or email, and add a follow-up date if something needs doing next."
              action={log}
            />
          )
        }
      </Loaded>
      {editing && (
        <ActivityForm
          on={of === "contacts" ? { contact_id: id } : { deal_id: id }}
          activity={editing === "new" ? undefined : editing}
          onClose={() => setEditing(undefined)}
        />
      )}
      {deleting && (
        <DeleteConfirmation
          kind="activity"
          id={deleting.id}
          name={deleting.description}
          onClose={() => setDeleting(undefined)}
        />
      )}
    </Panel>
  );
}

type Options = { showDeal: boolean; onEdit: (entry: Activity) => void; onDelete: (entry: Activity) => void };

/** More than fit in a tall window. */
const FIRST_ENTRIES = 25;
const ENTRY_HEIGHT = 100; // about as tall as they get

/** Draws the entries that fit in the window at once, and the rest a moment later. */
function Entries({ entries, ...options }: { entries: Activity[] } & Options) {
  const shown = useShowRest() ? entries : entries.slice(0, FIRST_ENTRIES);
  const waiting = entries.length - shown.length;
  return (
    <ul className="grid gap-1">
      {shown.map((entry) => (
        <Entry key={entry.id} entry={entry} {...options} />
      ))}
      {/* Keeps the page tall enough for going back to return to the same place. */}
      {waiting > 0 && <li aria-hidden="true" style={{ height: waiting * ENTRY_HEIGHT }} />}
    </ul>
  );
}

const Entry = memo(function Entry({ entry, showDeal, onEdit, onDelete }: { entry: Activity } & Options) {
  const { type, description, occurred_at, follow_up_date, done, deal_id, deal_name } = entry;
  const { mark, isPending } = useMarkDone();
  const written = type === "stage_change"; // by the app, so it can't be changed

  return (
    <li
      className={`-mx-2.5 grid grid-cols-[96px_minmax(0,1fr)_auto] gap-x-3 rounded-xl px-2.5 py-2.5 ${written ? "" : "hover:bg-page/70"}`}
    >
      <span className={`pt-px text-sm font-semibold ${written ? "text-soft" : "text-link"}`}>{TYPE_NAMES[type]}</span>
      <div className="min-w-0">
        <p className={`wrap-anywhere whitespace-pre-wrap ${written ? "text-soft" : "font-semibold"}`}>{description}</p>
        <p className="text-[13.5px] text-soft">
          <span className="num text-[12.5px]">{dateAndTime(occurred_at)}</span>
          {showDeal && deal_id && (
            <>
              {" "}
              on{" "}
              <Link to={`/deals/${deal_id}`} className="text-link hover:underline">
                {deal_name}
              </Link>
            </>
          )}
          , {addedBy(entry)}
        </p>
        {follow_up_date && (
          <p className="mt-1.5 flex items-center gap-3 text-sm">
            {done ? (
              <span className="text-soft">Follow-up for {shortDate(follow_up_date)}, done</span>
            ) : (
              <>
                <span className="text-soft">Follow-up</span>
                <DueLabel date={follow_up_date} />
              </>
            )}
            {/* Not disabled while saving, which would lose the keyboard's place. */}
            <Button look="link" onClick={() => !isPending && mark(entry, !done)}>
              {done ? "Mark not done" : "Mark done"}
            </Button>
          </p>
        )}
      </div>
      {!written && (
        <div className="flex items-start gap-3">
          <Button look="link" aria-label={`Edit ${description}`} onClick={() => onEdit(entry)}>
            Edit
          </Button>
          <Button look="link-danger" aria-label={`Delete ${description}`} onClick={() => onDelete(entry)}>
            Delete
          </Button>
        </div>
      )}
    </li>
  );
});
