import { useEffect, useId, useState, type KeyboardEvent } from "react";
import { Link, useNavigate } from "react-router";
import { useSearch } from "../api/queries";
import type { Found, SearchResults } from "../api/types";
import { StageLabel } from "../sections/deals/labels";
import { Avatar } from "./Avatar";
import { Numbers } from "./Numbers";
import { matches } from "./search";

const WAIT_MS = 150; // after the last key, so that a word typed quickly is one search

const KINDS = [
  { kind: "organizations", title: "Organizations" },
  { kind: "contacts", title: "Contacts" },
  { kind: "deals", title: "Deals" },
] as const;

type Row = Found & { path: string };
type Group = { title: string; more: number; rows: Row[] };

/** The results in the order they are shown, without empty groups. */
const groupsOf = (results: SearchResults | undefined, keep: (name: string) => boolean): Group[] =>
  KINDS.map(({ kind, title }) => {
    const { total, results: found } = results?.[kind] ?? { total: 0, results: [] };
    const rows = found.filter(({ name }) => keep(name)).map((row) => ({ ...row, path: `/${kind}/${row.id}` }));
    return { title, more: total - found.length, rows };
  }).filter(({ rows }) => rows.length);

/** The text, once it hasn't changed for a moment. */
function useSettled(text: string) {
  const [settled, setSettled] = useState(text);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(text), WAIT_MS);
    return () => clearTimeout(timer);
  }, [text]);
  return settled;
}

/** Finds organizations, contacts and deals by name, from any page. */
export function SearchBox() {
  const id = useId();
  const navigate = useNavigate();
  const [typed, setTyped] = useState("");
  const [isOpen, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(0);
  const text = typed.trim();
  const settled = useSettled(text);
  const { data, error, isPlaceholderData } = useSearch(settled);
  // Until the answer to this text arrives, only what is left of the one before that still fits it is shown.
  const isWaiting = text !== settled || isPlaceholderData || (!data && !error);
  const groups = groupsOf(data, (name) => !isWaiting || matches(text, [name]));
  const rows = groups.flatMap((group) => group.rows);
  const current = rows[Math.min(highlighted, rows.length - 1)];
  const showList = isOpen && text !== "";
  const optionId = (row: Row) => `${id}${row.path}`;

  const type = (value: string) => {
    setTyped(value);
    setOpen(true);
    setHighlighted(0);
  };
  const leave = () => {
    type("");
    setOpen(false);
  };

  function press(event: KeyboardEvent) {
    const move = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (move) {
      event.preventDefault(); // the cursor stays where it is
      if (!showList) setOpen(true);
      else if (current) setHighlighted((rows.indexOf(current) + move + rows.length) % rows.length);
    } else if (event.key === "Enter" && showList && current) {
      void navigate(current.path);
      leave();
    } else if (event.key === "Escape") setOpen(false);
  }

  return (
    <div
      className="relative w-[420px]"
      onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setOpen(false)}
    >
      <input
        type="text"
        role="combobox"
        aria-label="Search everything"
        aria-expanded={showList}
        aria-controls={`${id}list`}
        aria-autocomplete="list"
        aria-activedescendant={showList && current ? optionId(current) : undefined}
        autoComplete="off"
        spellCheck={false}
        placeholder="Search organizations, contacts and deals"
        value={typed}
        onChange={(event) => type(event.target.value)}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onKeyDown={press}
        className="h-10 w-full rounded-[10px] bg-panel px-3.5 placeholder:text-example"
      />
      {showList && (
        // Pressing the mouse here leaves the cursor in the box
        <div
          role="presentation"
          onMouseDown={(event) => event.preventDefault()}
          className="absolute top-full left-0 z-20 mt-1.5 w-[520px] rounded-[14px] bg-lifted p-2 shadow-xl"
        >
          <div id={`${id}list`} role="listbox" aria-label="Search results" className="grid gap-1.5">
            {groups.map((group) => (
              <Results
                key={group.title}
                group={group}
                more={isWaiting ? 0 : group.more}
                current={current}
                optionId={optionId}
                onHighlight={(row) => setHighlighted(rows.indexOf(row))}
                onOpen={leave}
              />
            ))}
          </div>
          {!rows.length && (
            <p role="status" className="px-2.5 py-2 wrap-anywhere text-soft">
              {isWaiting ? "Searching" : error ? `The search didn't work. ${error.message}` : `Nothing called ${text}`}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function Results({
  group: { title, rows },
  more,
  current,
  optionId,
  onHighlight,
  onOpen,
}: {
  group: Group;
  more: number;
  current: Row | undefined;
  optionId: (row: Row) => string;
  onHighlight: (row: Row) => void;
  onOpen: () => void;
}) {
  const headingId = useId();
  return (
    <div role="group" aria-labelledby={headingId}>
      <div id={headingId} className="flex justify-between px-2.5 pt-1 pb-0.5 text-[13.5px] text-soft">
        <span className="font-semibold">{title}</span>
        {more > 0 && (
          <span>
            <Numbers text={`${more.toLocaleString("en-US")} more`} />
          </span>
        )}
      </div>
      {rows.map((row) => (
        <Link
          key={row.path}
          id={optionId(row)}
          role="option"
          aria-selected={row === current}
          tabIndex={-1}
          to={row.path}
          onClick={onOpen}
          onMouseMove={() => row !== current && onHighlight(row)}
          className="flex items-center gap-3 rounded-[9px] px-2.5 py-1.5 aria-selected:bg-page"
        >
          {row.avatar_version !== undefined && (
            <Avatar id={row.id} name={row.name} version={row.avatar_version} size="list" />
          )}
          <span className="max-w-[60%] shrink-0 truncate font-semibold">{row.name}</span>
          <span className="min-w-0 flex-1 truncate text-[13.5px] text-soft">{row.organization_name}</span>
          {row.stage && <StageLabel stage={row.stage} />}
        </Link>
      ))}
    </div>
  );
}
