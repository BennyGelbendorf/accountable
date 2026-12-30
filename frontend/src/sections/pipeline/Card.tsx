import { Draggable } from "@hello-pangea/dnd";
import { Link } from "react-router";
import type { Deal } from "../../api/types";
import { isLong, money, shortDate } from "../../shared/format";
import { LateMark } from "../deals/labels";

/**
 * The whole card can be dragged, and opens its deal when clicked. With the keyboard, Space picks it up and Enter opens it.
 * Its link does all of that: `after:inset-0` stretches the link over the card.
 */
export function Card({ deal, index }: { deal: Deal; index: number }) {
  return (
    <Draggable draggableId={String(deal.id)} index={index}>
      {(provided, { isDragging }) => (
        <div
          ref={provided.innerRef}
          {...provided.draggableProps}
          role="group"
          aria-roledescription="Deal card"
          aria-label={deal.name}
          className={`relative mb-[7px] rounded-xl px-3 py-[11px] has-focus-visible:outline-3 has-focus-visible:-outline-offset-3 has-focus-visible:outline-cerulean ${isDragging ? "bg-lifted shadow-xl" : "bg-panel"}`}
        >
          <strong
            className={`num mb-[5px] flex h-[23px] items-center font-semibold tracking-[-0.05em] ${isLong(money(deal.value_cents)) ? "text-[15px]" : "text-[19px]"}`}
          >
            {money(deal.value_cents)}
          </strong>
          <h3 className="line-clamp-2 text-[14.5px] wrap-anywhere">
            <Link
              to={`/deals/${deal.id}`}
              title={deal.name}
              {...provided.dragHandleProps}
              role={undefined}
              className="outline-none! after:absolute after:inset-0"
            >
              {deal.name}
            </Link>
          </h3>
          <p className="truncate text-[13px] text-soft">{deal.organization_name ?? "No organization"}</p>
          <div
            data-testid="Card details"
            className="mt-2 flex flex-wrap items-center justify-between gap-x-1.5 gap-y-1 text-[12.5px]"
          >
            <span className="num whitespace-nowrap">{deal.close_date ? shortDate(deal.close_date) : "No date"}</span>
            {deal.is_late && <LateMark />}
            <span className="num">{deal.probability}%</span>
          </div>
        </div>
      )}
    </Draggable>
  );
}
