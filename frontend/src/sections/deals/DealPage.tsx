import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { useDeal } from "../../api/queries";
import type { Deal } from "../../api/types";
import { AddedBy } from "../../shared/AddedBy";
import { ContactLink } from "../../shared/Avatar";
import { DeleteConfirmation } from "../../shared/DeleteConfirmation";
import { fullDate, money } from "../../shared/format";
import { Details, RecordHeading, RecordLink } from "../../shared/page";
import { Panel } from "../../shared/Panel";
import { Loaded, RecordPlaceholder } from "../../shared/states";
import { Timeline } from "../activities/Timeline";
import { DealForm } from "./DealForm";
import { LateMark, StageLabel } from "./labels";
import { isOpen } from "./stages";

const BACK = { to: "/deals", name: "Deals" };

export function DealPage() {
  const query = useDeal(useParams().id!);
  return (
    <Loaded
      query={query}
      placeholder={<RecordPlaceholder />}
      missing={{ what: "deal", to: BACK.to, back: "Go to deals" }}
    >
      {(deal) => <Content key={deal.id} deal={deal} />}
    </Loaded>
  );
}

function Content({ deal }: { deal: Deal }) {
  const [open, setOpen] = useState<"edit" | "delete">();
  const navigate = useNavigate();
  const { id, name, stage } = deal;
  const close = () => setOpen(undefined);

  return (
    <>
      <RecordHeading
        name={name}
        labels={
          <>
            <StageLabel stage={stage} />
            {deal.is_late && <LateMark />}
          </>
        }
        back={BACK}
        onEdit={() => setOpen("edit")}
        onDelete={() => setOpen("delete")}
      />
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] items-start gap-3.5">
        <Panel title="Details">
          <Details
            items={[
              [
                "Value",
                <span className="num text-[25px] font-semibold tracking-[-0.05em]">{money(deal.value_cents)}</span>,
              ],
              ["Probability of close", <span className="num">{deal.probability}%</span>],
              [
                isOpen(stage) ? "Expected close date" : "Close date",
                deal.close_date && <span className="num">{fullDate(deal.close_date)}</span>,
              ],
              [
                "Organization",
                deal.organization_id && (
                  <RecordLink to={`/organizations/${deal.organization_id}`} name={deal.organization_name} />
                ),
              ],
              [
                "Main contact",
                <ContactLink id={deal.contact_id} name={deal.contact_name} version={deal.contact_avatar_version} />,
              ],
            ]}
          />
          <AddedBy record={deal} />
        </Panel>
        <Timeline of="deals" id={id} />
      </div>
      {open === "edit" && <DealForm deal={deal} onClose={close} />}
      {open === "delete" && (
        <DeleteConfirmation kind="deal" id={id} name={name} onClose={close} onDeleted={() => navigate(BACK.to)} />
      )}
    </>
  );
}
