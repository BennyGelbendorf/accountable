import { useState } from "react";
import { useDeals } from "../../api/queries";
import type { Deal } from "../../api/types";
import { ContactLink } from "../../shared/Avatar";
import { Button } from "../../shared/Button";
import { column, DataTable } from "../../shared/DataTable";
import { DeleteConfirmation } from "../../shared/DeleteConfirmation";
import { fullDate, isLong, money } from "../../shared/format";
import { Dash, PageHeading, RecordLink } from "../../shared/page";
import { EmptyState } from "../../shared/states";
import { DealForm } from "./DealForm";
import { LateMark, StageLabel } from "./labels";
import { stageOrder } from "./stages";

const make = column<Deal>();

const columns = [
  make("Name", (row) => row.name, {
    width: "16.6%",
    show: (row) => <RecordLink to={`/deals/${row.id}`} name={row.name} />,
  }),
  make("Organization", (row) => row.organization_name, {
    width: "15.1%",
    show: (row) => <RecordLink to={`/organizations/${row.organization_id}`} name={row.organization_name} />,
  }),
  make("Main contact", (row) => row.contact_name, {
    width: "17%",
    show: (row) => <ContactLink id={row.contact_id} name={row.contact_name} version={row.contact_avatar_version} />,
  }),
  make("Stage", (row) => stageOrder(row.stage), { width: "11.6%", show: (row) => <StageLabel stage={row.stage} /> }),
  make("Value", (row) => row.value_cents, {
    width: "12%",
    right: true,
    show: (row) => (
      <span
        className={`num ${isLong(money(row.value_cents)) ? "text-[11.5px]" : "text-[13.5px]"} ${row.value_cents === null ? "text-soft" : ""}`}
      >
        {money(row.value_cents)}
      </span>
    ),
  }),
  make("Probability", (row) => row.probability, {
    width: "9.8%",
    right: true,
    show: (row) => <span className="num">{row.probability}%</span>,
  }),
  make("Close date", (row) => row.close_date, {
    width: "17.9%",
    right: true,
    show: (row) =>
      row.close_date ? (
        <span className="num text-[13.5px]">
          {row.is_late && <LateMark />} {fullDate(row.close_date)}
        </span>
      ) : (
        <Dash />
      ),
  }),
];

export function DealsPage() {
  const query = useDeals();
  const [editing, setEditing] = useState<Deal | "new">();
  const [deleting, setDeleting] = useState<Deal>();
  const add = (
    <Button look="primary" onClick={() => setEditing("new")}>
      Add deal
    </Button>
  );

  return (
    <>
      <PageHeading title="Deals">{!!query.data?.length && add}</PageHeading>
      <DataTable
        label="deals"
        query={query}
        columns={columns}
        searched={(row) => [row.name, row.organization_name, row.contact_name, row.stage]}
        empty={
          <EmptyState
            title="The sales you are working on"
            text="Add a deal with just a name. Its value, contact and close date can follow."
            action={add}
          />
        }
        onEdit={setEditing}
        onDelete={setDeleting}
      />
      {editing && <DealForm deal={editing === "new" ? undefined : editing} onClose={() => setEditing(undefined)} />}
      {deleting && <DeleteConfirmation kind="deal" {...deleting} onClose={() => setDeleting(undefined)} />}
    </>
  );
}
