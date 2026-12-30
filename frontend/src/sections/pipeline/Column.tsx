import { Droppable } from "@hello-pangea/dnd";
import { memo } from "react";
import type { Deal } from "../../api/types";
import { isLong, plural, usd } from "../../shared/format";
import { Numbers } from "../../shared/Numbers";
import type { StageInfo } from "../deals/stages";
import { totals } from "./board";
import { Card } from "./Card";

export function Column({
  stage,
  deals,
  showAll,
  onAdd,
}: {
  stage: StageInfo;
  deals: Deal[];
  showAll: boolean;
  onAdd: () => void;
}) {
  const { count, value, expected } = totals(deals);
  return (
    <section
      aria-label={stage.name}
      className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-[18px]"
      style={{ background: `color-mix(in srgb, ${stage.fill} 20%, transparent)` }}
    >
      <header
        className={`relative px-3.5 pt-3.5 pb-3 text-[19px] font-bold tracking-[-0.02em] ${stage.text}`}
        style={{ background: stage.fill }}
      >
        <h2 className="mb-1 font-bold">{stage.name}</h2>
        <div className="num flex h-7 items-center text-[21px] tracking-[-0.05em]">
          {isLong(usd(value)) ? (
            <span className="-mx-1.5 rounded-[6px] px-1.5 text-[16px]" style={{ background: stage.label }}>
              {usd(value)}
            </span>
          ) : (
            usd(value)
          )}
        </div>
        <button
          type="button"
          onClick={onAdd}
          aria-label={`Add deal to ${stage.name}`}
          className="absolute top-2.5 right-2.5 size-[30px] rounded-[9px] bg-panel text-xl leading-none font-semibold text-ink hover:bg-page"
        >
          +
        </button>
      </header>
      <p className="px-3.5 pt-[9px] pb-2 text-[13px] leading-[1.4]">
        <Numbers text={plural(count, "deal")} />
        <br />
        <span className="num">{usd(expected)}</span> expected
      </p>
      <Droppable droppableId={stage.name}>
        {(provided, { isDraggingOver }) => (
          <div
            ref={provided.innerRef}
            {...provided.droppableProps}
            className={`min-h-0 flex-1 overflow-y-auto px-[7px] pb-2 [scrollbar-width:none] ${isDraggingOver ? "bg-panel/40" : ""}`}
          >
            <Cards deals={showAll ? deals : deals.slice(0, FIRST_CARDS)} />
            {provided.placeholder}
          </div>
        )}
      </Droppable>
    </section>
  );
}

// Cards don't change while another is dragged over them, so there is no need to draw them again.
const Cards = memo(({ deals }: { deals: Deal[] }) =>
  deals.map((deal, index) => <Card key={deal.id} deal={deal} index={index} />),
);

/** More than fit in a tall window. */
const FIRST_CARDS = 15;
