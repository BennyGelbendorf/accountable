import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { useContact } from "../../api/queries";
import type { ContactPage as Contact } from "../../api/types";
import { AddedBy } from "../../shared/AddedBy";
import { Avatar } from "../../shared/Avatar";
import { DeleteConfirmation } from "../../shared/DeleteConfirmation";
import { Details, RecordHeading, RecordLink } from "../../shared/page";
import { Panel } from "../../shared/Panel";
import { Loaded, RecordPlaceholder } from "../../shared/states";
import { Timeline } from "../activities/Timeline";
import { DealList } from "../deals/DealList";
import { ContactForm } from "./ContactForm";
import { StatusLabel } from "./StatusLabel";

const BACK = { to: "/contacts", name: "Contacts" };

export function ContactPage() {
  const query = useContact(useParams().id!);
  return (
    <Loaded
      query={query}
      placeholder={<RecordPlaceholder />}
      missing={{ what: "contact", to: BACK.to, back: "Go to contacts" }}
    >
      {(contact) => <Content key={contact.id} contact={contact} />}
    </Loaded>
  );
}

function Content({ contact }: { contact: Contact }) {
  const [open, setOpen] = useState<"edit" | "delete">();
  const navigate = useNavigate();
  const { id, name, email, phone, job_title, deals } = contact;
  const close = () => setOpen(undefined);

  return (
    <>
      <RecordHeading
        picture={<Avatar id={id} name={name} version={contact.avatar_version} size="page" />}
        name={name}
        labels={<StatusLabel status={contact.status} />}
        back={BACK}
        onEdit={() => setOpen("edit")}
        onDelete={() => setOpen("delete")}
      />
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] items-start gap-3.5">
        <div className="grid gap-3.5">
          <Panel title="Details">
            <Details
              items={[
                [
                  "Organization",
                  contact.organization_id && (
                    <RecordLink to={`/organizations/${contact.organization_id}`} name={contact.organization_name} />
                  ),
                ],
                ["Job title", job_title],
                [
                  "Email",
                  email && (
                    <a href={`mailto:${email}`} className="text-link hover:underline">
                      {email}
                    </a>
                  ),
                ],
                [
                  "Phone",
                  phone && (
                    <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className="num text-link hover:underline">
                      {phone}
                    </a>
                  ),
                ],
              ]}
            />
            <AddedBy record={contact} />
          </Panel>
          <Panel title="Deals">
            <DealList
              deals={deals}
              compact
              empty="No deals yet. Choose this main contact when you add or edit a deal."
            />
          </Panel>
        </div>
        <Timeline of="contacts" id={id} />
      </div>
      {open === "edit" && <ContactForm contact={contact} onClose={close} />}
      {open === "delete" && (
        <DeleteConfirmation kind="contact" id={id} name={name} onClose={close} onDeleted={() => navigate(BACK.to)} />
      )}
    </>
  );
}
