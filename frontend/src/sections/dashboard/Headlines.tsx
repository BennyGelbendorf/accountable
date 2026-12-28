import type { Dashboard } from "../../api/types";
import { dueText, isLong, usd } from "../../shared/format";
import { Numbers } from "../../shared/Numbers";

/** Compares this month with last month. */
export function comparison(now: number, before: number) {
  if (now === before) return "The same as last month";
  return `${usd(Math.abs(now - before))} ${now > before ? "more" : "less"} than last month`;
}

export function Headlines({ data }: { data: Dashboard }) {
  const open = usd(data.open_value_cents);
  const oldest = data.overdue_count ? data.follow_ups[0]?.follow_up_date : undefined;
  return (
    <div className="mb-5 flex items-end gap-10">
      <h1 className="text-[18px]">
        Open pipeline
        {/* A very large amount gets smaller type, so the others still fit beside it. */}
        <b
          className={`num mt-1.5 block leading-none font-semibold tracking-[-0.07em] ${isLong(open) ? "text-[44px]" : "text-[62px]"}`}
        >
          {open}
        </b>
      </h1>
      <Figure name="Expected revenue" value={usd(data.expected_cents)} note="Value times probability" />
      <Figure
        name="Won this month"
        value={usd(data.won_this_month_cents)}
        note={comparison(data.won_this_month_cents, data.won_last_month_cents)}
      />
      <Figure
        name="Overdue follow-ups"
        value={String(data.overdue_count)}
        note={oldest ? `Oldest is ${dueText(oldest)}` : "Nothing is overdue"}
        alert={data.overdue_count > 0}
      />
    </div>
  );
}

const Figure = ({ name, value, note, alert }: { name: string; value: string; note: string; alert?: boolean }) => (
  <section aria-label={name}>
    <h2 className="text-[15px] font-normal tracking-normal">{name}</h2>
    <b className={`num block text-[25px] font-semibold tracking-[-0.05em] ${alert ? "text-alert" : ""}`}>{value}</b>
    <small className="block text-[13.5px] text-soft">
      <Numbers text={note} />
    </small>
  </section>
);
