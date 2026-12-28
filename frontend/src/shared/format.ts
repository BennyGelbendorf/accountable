/** Money, dates and counts, as they are shown everywhere. */

const whole = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const exact = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

/** `$48,000`, with cents only when there are some. */
export const usd = (cents: number) => (cents % 100 === 0 ? whole : exact).format(cents / 100);

export const money = (cents: number | null) => (cents === null ? "No value" : usd(cents));

/** Amounts longer than `$9,999,999` need smaller type to stay whole in a narrow place. */
export const isLong = (amount: string) => amount.length > 10;

/** For a chart's axis: `$0`, `$2.5k`, `$40k`, `$1.2M`. */
export function shortUsd(cents: number) {
  const dollars = cents / 100;
  if (dollars >= 1_000_000) return `$${+(dollars / 1_000_000).toFixed(1)}M`;
  if (dollars >= 1_000) return `$${+(dollars / 1_000).toFixed(1)}k`;
  return `$${+dollars.toFixed(2)}`;
}

/** Reads an amount typed as `48000`, `48,000.50` or `$48,000`. Undefined when it isn't one. */
export function parseMoney(text: string): number | null | undefined {
  const typed = text.trim();
  if (!typed) return null;
  if (!/^\$?\s*(\d+|\d{1,3}(,\d{3})+)?(\.\d{0,2})?$/.test(typed) || !/\d/.test(typed)) return undefined;
  const [dollars = "", cents = ""] = typed.replace(/[$,\s]/g, "").split(".");
  return Number(dollars) * 100 + Number(cents.padEnd(2, "0"));
}

/** The amount as it is put in a form: `48,000` or `48,000.50`. */
export const moneyInput = (cents: number | null) => (cents === null ? "" : usd(cents).slice(1));

export function plural(count: number, word: string) {
  const many = /[^aeiou]y$/.test(word) ? `${word.slice(0, -1)}ies` : `${word}s`;
  return `${count.toLocaleString("en-US")} ${count === 1 ? word : many}`;
}

/** Joins as in a sentence: "a, b and c". */
export const listOf = (parts: string[]) =>
  parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;

const two = (n: number) => String(n).padStart(2, "0");

/** The plain date on this computer, such as "2026-12-27". */
export const isoDate = (moment = new Date()) =>
  `${moment.getFullYear()}-${two(moment.getMonth() + 1)}-${two(moment.getDate())}`;

// Plain dates are handled as UTC throughout, so they never shift by a day.
const utc = (iso: string) => new Date(`${iso}T00:00:00Z`);
const asDate = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" });
const withYear = asDate({ month: "short", day: "numeric", year: "numeric" });
const withoutYear = asDate({ month: "short", day: "numeric" });
const monthOnly = asDate({ month: "short" });
const monthAndYear = asDate({ month: "long", year: "numeric" });

export const daysBetween = (from: string, to: string) =>
  Math.round((utc(to).getTime() - utc(from).getTime()) / 86_400_000);

export const fullDate = (iso: string) => withYear.format(utc(iso));

/** `Mar 5`, with the year only when it could be mistaken for another one. */
export const shortDate = (iso: string, today = isoDate()) =>
  (Math.abs(daysBetween(today, iso)) > 180 ? withYear : withoutYear).format(utc(iso));

export const monthName = (iso: string) => monthOnly.format(utc(iso));
export const fullMonth = (iso: string) => monthAndYear.format(utc(iso));

/** A follow-up date: "2 days overdue", "Due today", or the date. */
export function dueText(iso: string, today = isoDate()) {
  const overdue = daysBetween(iso, today);
  if (overdue > 0) return `${plural(overdue, "day")} overdue`;
  return overdue === 0 ? "Due today" : shortDate(iso, today);
}

const moment = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

/** A stored UTC time, shown in local time. */
export const dateAndTime = (utcTime: string) => moment.format(new Date(utcTime));

/** For a date and time field, in local time: "2026-12-27T14:05". */
export const timeInput = (time: Date) => `${isoDate(time)}T${two(time.getHours())}:${two(time.getMinutes())}`;
