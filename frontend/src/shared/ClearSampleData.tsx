import { useState } from "react";
import { useSampleData, useSave } from "../api/queries";
import type { SampleData } from "../api/types";
import { Confirmation } from "./Confirmation";
import { listOf, plural } from "./format";
import { useMessage } from "./messages";

/** At the bottom of the navigation while any sample records remain. */
export function ClearSampleData() {
  const { data } = useSampleData();
  const [asking, setAsking] = useState(false);
  if (!data?.total) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => setAsking(true)}
        className="w-full rounded-[10px] p-2.5 text-left text-sm font-semibold hover:bg-midnight/10"
      >
        Clear sample data
      </button>
      {asking && <Ask counts={data} onClose={() => setAsking(false)} />}
    </>
  );
}

function Ask({ counts, onClose }: { counts: SampleData; onClose: () => void }) {
  const save = useSave<SampleData>();
  const showMessage = useMessage();
  const { organizations, contacts, deals, activities } = counts;
  const parts = [
    organizations && plural(organizations, "organization"),
    contacts && plural(contacts, "contact"),
    deals && plural(deals, "deal"),
    activities && plural(activities, "activity"),
  ].filter((part) => part !== 0);

  return (
    <Confirmation
      title="Clear the sample data?"
      action="Clear sample data"
      onClose={onClose}
      onConfirm={async () => {
        await save.mutateAsync({ method: "POST", path: "/sample-data/clear", body: {} });
        showMessage("Sample data cleared");
        onClose();
      }}
    >
      <p>{`This removes the ${listOf(parts)} that came with Accountable, including any that people have edited. It clears them for the whole team.`}</p>
      <p>Records people added are kept, without links to the ones removed.</p>
      {counts.own_activities_lost > 0 && (
        <p className="font-semibold text-alert">{`${plural(counts.own_activities_lost, "activity")} people logged on sample records will be deleted too.`}</p>
      )}
      <p className="text-soft">This can't be undone.</p>
    </Confirmation>
  );
}
