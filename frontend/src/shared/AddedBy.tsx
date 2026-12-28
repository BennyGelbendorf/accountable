import type { Authorship } from "../api/types";
import { fullDate, isoDate } from "./format";

const SAMPLE = "Sample data"; // what the backend answers for the records that came with Accountable

/** For the end of a line about an activity: "added by Jane Smith". */
export const addedBy = ({ added_by }: Authorship) => (added_by === SAMPLE ? "sample data" : `added by ${added_by}`);

/** Under a record's details: "Added by Jane Smith on Mar 3, 2026. Last changed by Omar Reyes." */
export function AddedBy({ record }: { record: Authorship }) {
  const { added_by, created_at, last_changed_by } = record;
  return (
    <p className="mt-5 text-[13.5px] wrap-anywhere text-soft">
      {added_by === SAMPLE ? "Sample data, added" : `Added by ${added_by}`} on{" "}
      <span className="num text-[12.5px]">{fullDate(isoDate(new Date(created_at)))}</span>.
      {last_changed_by && ` Last changed by ${last_changed_by}.`}
    </p>
  );
}
