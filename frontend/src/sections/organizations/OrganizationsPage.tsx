import { useState } from "react";
import { useOrganizations } from "../../api/queries";
import type { Organization } from "../../api/types";
import { Button } from "../../shared/Button";
import { column, DataTable } from "../../shared/DataTable";
import { DeleteConfirmation } from "../../shared/DeleteConfirmation";
import { isLong, usd } from "../../shared/format";
import { Dash, OutsideLink, PageHeading, RecordLink } from "../../shared/page";
import { EmptyState } from "../../shared/states";
import { OrganizationForm } from "./OrganizationForm";

const make = column<Organization>();
const number = (value: number | string) => <span className="num text-sm">{value}</span>;

const columns = [
  make("Name", (row) => row.name, {
    width: "23%",
    show: (row) => <RecordLink to={`/organizations/${row.id}`} name={row.name} />,
  }),
  make("Industry", (row) => row.industry, { width: "20%", show: (row) => row.industry ?? <Dash /> }),
  make("Website", (row) => row.website && websiteName(row.website), {
    width: "21%",
    show: (row) => (row.website ? <OutsideLink href={row.website} text={websiteName(row.website)} /> : <Dash />),
  }),
  make("Contacts", (row) => row.contact_count, { width: "10%", right: true, show: (row) => number(row.contact_count) }),
  make("Open deals", (row) => row.open_deal_count, {
    width: "12%",
    right: true,
    show: (row) => number(row.open_deal_count),
  }),
  make("Open value", (row) => row.open_value_cents, {
    width: "14%",
    right: true,
    show: ({ open_value_cents }) => {
      const value = usd(open_value_cents);
      return (
        <span title={value} className={`num ${isLong(value) ? "text-[11.5px]" : "text-sm"}`}>
          {value}
        </span>
      );
    },
  }),
];

/** Without the part that every address has. */
export const websiteName = (website: string) => website.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");

export function OrganizationsPage() {
  const query = useOrganizations();
  const [editing, setEditing] = useState<Organization | "new">();
  const [deleting, setDeleting] = useState<Organization>();
  const add = (
    <Button look="primary" onClick={() => setEditing("new")}>
      Add organization
    </Button>
  );

  return (
    <>
      <PageHeading title="Organizations">{!!query.data?.length && add}</PageHeading>
      <DataTable
        label="organizations"
        query={query}
        columns={columns}
        searched={(row) => [row.name, row.industry, row.website]}
        empty={
          <EmptyState
            title="The companies you do business with"
            text="Add an organization to keep its contacts, deals and notes together."
            action={add}
          />
        }
        onEdit={setEditing}
        onDelete={setDeleting}
      />
      {editing && (
        <OrganizationForm
          organization={editing === "new" ? undefined : editing}
          onClose={() => setEditing(undefined)}
        />
      )}
      {deleting && <DeleteConfirmation kind="organization" {...deleting} onClose={() => setDeleting(undefined)} />}
    </>
  );
}
