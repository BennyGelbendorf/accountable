import { useDeleteImpact, useSave } from "../api/queries";
import type { DeleteImpact } from "../api/types";
import { Confirmation } from "./Confirmation";
import { listOf, plural } from "./format";
import { useMessage } from "./messages";

export type Kind = "organization" | "contact" | "deal" | "activity";

const PATHS: Record<Kind, string> = {
  organization: "organizations",
  contact: "contacts",
  deal: "deals",
  activity: "activities",
};

/** What happens to the records linked to the one being deleted. */
export function impactText(kind: Kind, impact: DeleteImpact): string[] {
  const { contacts_kept, deals_kept, activities_moved, activities_deleted, moved_to } = impact;
  if (kind === "organization") {
    const kept = [contacts_kept && plural(contacts_kept, "contact"), deals_kept && plural(deals_kept, "deal")].filter(
      (part) => part !== 0,
    );
    return [
      kept.length ? `Its ${listOf(kept)} will be kept, without an organization.` : "It has no contacts or deals.",
    ];
  }
  if (kind === "contact") {
    const lines = [];
    if (deals_kept) lines.push(`Their ${plural(deals_kept, "deal")} will be kept, without a main contact.`);
    if (activities_deleted)
      lines.push(`${plural(activities_deleted, "activity")} logged on this contact will be deleted.`);
    return lines.length ? lines : ["They have no deals or activities."];
  }
  if (kind === "deal") {
    if (activities_moved)
      return [`Its ${plural(activities_moved, "activity")} will move to ${moved_to}, the main contact.`];
    if (activities_deleted)
      return [`Its ${plural(activities_deleted, "activity")} will be deleted, because it has no main contact.`];
    return ["It has no notes, calls or emails."];
  }
  return ["Nothing else will change."];
}

type Props = { kind: Kind; id: number; name: string; onClose: () => void; onDeleted?: () => void };

export function DeleteConfirmation({ kind, id, name, onClose, onDeleted }: Props) {
  const path = `/${PATHS[kind]}/${id}`;
  const impact = useDeleteImpact(path, kind !== "activity");
  const save = useSave();
  const showMessage = useMessage();
  const lines = kind === "activity" ? ["Nothing else will change."] : impact.data && impactText(kind, impact.data);

  return (
    <Confirmation
      title={kind === "activity" ? "Delete this activity?" : `Delete ${name}?`}
      action={`Delete ${kind}`}
      ready={!!lines}
      onClose={onClose}
      onConfirm={async () => {
        await save.mutateAsync({ method: "DELETE", path });
        showMessage(kind === "activity" ? "Activity deleted" : `${name} deleted`);
        onClose();
        onDeleted?.();
      }}
    >
      {kind === "activity" && <p className="wrap-anywhere">“{name}”</p>}
      {impact.error ? <p role="alert">{impact.error.message}</p> : lines?.map((line) => <p key={line}>{line}</p>)}
      <p className="text-soft">This can't be undone.</p>
    </Confirmation>
  );
}
