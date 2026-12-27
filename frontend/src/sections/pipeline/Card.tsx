import { Draggable } from "@hello-pangea/dnd";
import { Link, useNavigate } from "react-router";
import type { Deal } from "../../api/types";
import { isLong, money, shortDate } from "../../shared/format";
import { LateMark } from "../deals/labels";

/** The whole card can be dragged, and opens its deal when clicked. With the keyboard, Space picks it up and Enter opens it. */
export function Card({ deal, index }: { deal: Deal; index: number }) {
  const navigate = useNavigate();
  const address = `/deals/${deal.id}`;
  return (
    <Draggable draggableId={String(deal.id)} index={index}>
      {(provided, { isDragging }) => (
        <div
          ref={provided.innerRef}
          {...provided.draggableProps}
          {...provided.dragHandleProps}
          role="group"
          aria-roledescription="Deal card"
          aria-label={deal.name}
          onClick={(event) => {
            // The link inside looks after its own clicks, including those that open a new tab.
            if (!event.defaultPrevented && !(event.target as Element).closest("a")) navigate(address);
          }}
          onKeyDown={(event) => event.key === "Enter" && !isDragging && navigate(address)}
          className={`mb-[7px] cursor-pointer rounded-xl bg-white px-3 py-[11px] -outline-offset-3! ${isDragging ? "shadow-xl" : ""}`}
        >
          <strong className={`num mb-[5px] flex h-[23px] items-center font-semibold tracking-[-0.05em] ${isLong(money(deal.value_cents)) ? "text-[15px]" : "text-[19px]"}`}>{money(deal.value_cents)}</strong>
          <h3 className="line-clamp-2 text-[14.5px] wrap-anywhere"><Link to={address} tabIndex={-1} draggable={false} title={deal.name}>{deal.name}</Link></h3>
          <p className="truncate text-[13px] text-soft">{deal.organization_name ?? "No organization"}</p>
          <div className="mt-2 flex items-center justify-between text-[12.5px]">
            <span className="num">{deal.close_date ? shortDate(deal.close_date) : "No date"}</span>
            {deal.is_late && <LateMark />}
            <span className="num">{deal.probability}%</span>
          </div>
        </div>
      )}
    </Draggable>
  );
}
