import { daysBetween, dueText, isoDate } from "../../shared/format";
import { Numbers } from "../../shared/Numbers";

/** When a follow-up is due. Overdue ones say so, as well as being red. */
export function DueLabel({ date, className = "" }: { date: string; className?: string }) {
  const ahead = daysBetween(isoDate(), date);
  const look = ahead < 0 ? "bg-alert-fill text-white" : ahead === 0 ? "bg-marigold text-midnight" : "bg-page";
  return (
    <span
      className={`inline-block rounded-[7px] px-2 py-1 text-center text-[12.5px] font-semibold whitespace-nowrap ${look} ${className}`}
    >
      {ahead > 0 ? <span className="num">{dueText(date)}</span> : <Numbers text={dueText(date)} />}
    </span>
  );
}
