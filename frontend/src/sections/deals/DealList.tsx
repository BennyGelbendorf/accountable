import type { Deal } from "../../api/types";
import { fullDate, money } from "../../shared/format";
import { RecordLink } from "../../shared/page";
import { LateMark, StageLabel } from "./labels";

/** The deals on an organization's or a contact's page. */
export function DealList({ deals, empty, compact = false }: { deals: Deal[]; empty: string; compact?: boolean }) {
  if (!deals.length) return <p className="text-soft">{empty}</p>;
  return (
    <ul className={compact ? "grid gap-3" : "grid gap-1"}>
      {deals.map((deal) => (
        <li
          key={deal.id}
          className={
            compact
              ? "grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1"
              : "grid min-h-10 grid-cols-[minmax(0,1.6fr)_1fr_110px_170px] items-center gap-4"
          }
        >
          <span className="truncate">
            <RecordLink to={`/deals/${deal.id}`} name={deal.name} />
          </span>
          <span className={`num ${compact ? "text-right" : ""}`}>{money(deal.value_cents)}</span>
          <span>
            <StageLabel stage={deal.stage} />
          </span>
          <span className="num flex items-center justify-end gap-2 text-[13px] text-soft">
            {deal.is_late && <LateMark />}
            {deal.close_date && fullDate(deal.close_date)}
          </span>
        </li>
      ))}
    </ul>
  );
}
