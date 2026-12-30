import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { useOrganization } from "../../api/queries";
import type { OrganizationPage as Organization } from "../../api/types";
import { AddedBy } from "../../shared/AddedBy";
import { ContactLink } from "../../shared/Avatar";
import { DeleteConfirmation } from "../../shared/DeleteConfirmation";
import { plural, usd } from "../../shared/format";
import { Numbers } from "../../shared/Numbers";
import { Details, OutsideLink, RecordHeading } from "../../shared/page";
import { Panel } from "../../shared/Panel";
import { Loaded, RecordPlaceholder } from "../../shared/states";
import { StatusLabel } from "../contacts/StatusLabel";
import { DealList } from "../deals/DealList";
import { OrganizationForm } from "./OrganizationForm";
import { websiteName } from "./OrganizationsPage";

const BACK = { to: "/organizations", name: "Organizations" };

export function OrganizationPage() {
  const query = useOrganization(useParams().id!);
  return (
    <Loaded
      query={query}
      placeholder={<RecordPlaceholder />}
      missing={{ what: "organization", to: BACK.to, back: "Go to organizations" }}
    >
      {(organization) => <Content organization={organization} />}
    </Loaded>
  );
}

function Content({ organization }: { organization: Organization }) {
  const [open, setOpen] = useState<"edit" | "delete">();
  const navigate = useNavigate();
  const { id, name, industry, website, notes, contacts, deals } = organization;
  const close = () => setOpen(undefined);

  return (
    <>
      <RecordHeading name={name} back={BACK} onEdit={() => setOpen("edit")} onDelete={() => setOpen("delete")} />
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] items-start gap-3.5">
        <Panel title="Details">
          <Details
            items={[
              [
                "Open deals",
                <>
                  <span className="num">{usd(organization.open_value_cents)}</span> in{" "}
                  <Numbers text={plural(organization.open_deal_count, "deal")} />
                </>,
              ],
              ["Industry", industry],
              ["Website", website && <OutsideLink href={website} text={websiteName(website)} />],
              ["Notes", notes],
            ]}
          />
          <AddedBy record={organization} />
        </Panel>
        <div className="grid gap-3.5">
          <Panel title="Contacts">
            {contacts.length ? (
              <ul className="grid gap-1">
                {contacts.map((contact) => (
                  <li
                    key={contact.id}
                    className="grid min-h-10 grid-cols-[minmax(0,1fr)_minmax(0,1fr)_90px] items-center gap-4"
                  >
                    <span className="min-w-0 whitespace-nowrap">
                      <ContactLink id={contact.id} name={contact.name} version={contact.avatar_version} />
                    </span>
                    <span className="truncate text-soft">{contact.job_title}</span>
                    <span className="text-right">
                      <StatusLabel status={contact.status} />
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-soft">No contacts yet. Choose this organization when you add or edit a contact.</p>
            )}
          </Panel>
          <Panel title="Deals">
            <DealList deals={deals} empty="No deals yet. Choose this organization when you add or edit a deal." />
          </Panel>
        </div>
      </div>
      {open === "edit" && <OrganizationForm organization={organization} onClose={close} />}
      {open === "delete" && (
        <DeleteConfirmation
          kind="organization"
          id={id}
          name={name}
          onClose={close}
          onDeleted={() => navigate(BACK.to)}
        />
      )}
    </>
  );
}
