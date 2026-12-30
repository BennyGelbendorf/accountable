import { useState } from "react";
import { useContacts } from "../../api/queries";
import type { Contact, Status } from "../../api/types";
import { ContactLink } from "../../shared/Avatar";
import { Button } from "../../shared/Button";
import { column, DataTable } from "../../shared/DataTable";
import { DeleteConfirmation } from "../../shared/DeleteConfirmation";
import { Dash, PageHeading, RecordLink } from "../../shared/page";
import { EmptyState } from "../../shared/states";
import { ContactForm } from "./ContactForm";
import { StatusLabel, STATUSES } from "./StatusLabel";

const make = column<Contact>();

const columns = [
  make("Name", (row) => row.name, {
    width: "20%",
    show: (row) => <ContactLink id={row.id} name={row.name} version={row.avatar_version} />,
  }),
  make("Job title", (row) => row.job_title, {
    width: "16.5%",
    show: (row) => (row.job_title ? <span title={row.job_title}>{row.job_title}</span> : <Dash />),
  }),
  make("Organization", (row) => row.organization_name, {
    width: "17%",
    show: (row) => <RecordLink to={`/organizations/${row.organization_id}`} name={row.organization_name} />,
  }),
  make("Email", (row) => row.email, {
    width: "21.5%",
    show: (row) =>
      row.email ? (
        <a href={`mailto:${row.email}`} title={row.email} className="text-sm text-link hover:underline">
          {row.email}
        </a>
      ) : (
        <Dash />
      ),
  }),
  make("Phone", (row) => row.phone, {
    width: "14.4%",
    show: (row) => (row.phone ? <span className="num text-[13px]">{row.phone}</span> : <Dash />),
  }),
  // Lead, Qualified, Customer: the order a contact goes through them
  make("Status", (row) => STATUSES.indexOf(row.status), {
    width: "10.6%",
    show: (row) => <StatusLabel status={row.status} />,
  }),
];

const FILTERS = ["All", ...STATUSES] as const;

export function ContactsPage() {
  const query = useContacts();
  const [status, setStatus] = useState<Status | "All">("All");
  const [editing, setEditing] = useState<Contact | "new">();
  const [deleting, setDeleting] = useState<Contact>();
  const add = (
    <Button look="primary" onClick={() => setEditing("new")}>
      Add contact
    </Button>
  );

  return (
    <>
      <PageHeading title="Contacts">{!!query.data?.length && add}</PageHeading>
      <DataTable
        label="contacts"
        query={query}
        columns={columns}
        searched={(row) => [row.name, row.job_title, row.organization_name, row.email, row.phone, row.status]}
        filter={
          <div role="group" aria-label="Status" className="flex gap-1 rounded-[9px] bg-field p-1">
            {FILTERS.map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={status === name}
                onClick={() => setStatus(name)}
                className={`rounded-[7px] px-3 py-1.5 text-sm font-semibold ${status === name ? "bg-ink text-on-ink" : "hover:bg-panel/60"}`}
              >
                {name}
              </button>
            ))}
          </div>
        }
        keep={(row) => status === "All" || row.status === status}
        empty={
          <EmptyState
            title="The people you deal with"
            text="Add a contact to log your calls, emails and notes with them. New contacts start as leads."
            action={add}
          />
        }
        onEdit={setEditing}
        onDelete={setDeleting}
      />
      {editing && (
        <ContactForm contact={editing === "new" ? undefined : editing} onClose={() => setEditing(undefined)} />
      )}
      {deleting && <DeleteConfirmation kind="contact" {...deleting} onClose={() => setDeleting(undefined)} />}
    </>
  );
}
