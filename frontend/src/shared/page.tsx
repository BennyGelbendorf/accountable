import type { ReactNode } from "react";
import { Link } from "react-router";
import { Button, buttonClass } from "./Button";

/** The heading of a table's page. */
export function PageHeading({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-4 flex items-end justify-between">
      <h1 className="text-[34px] tracking-[-0.03em]">{title}</h1>
      {children}
    </div>
  );
}

/** The heading of a record's page, with a way back to its table. */
export function RecordHeading({
  picture,
  name,
  labels,
  back,
  onEdit,
  onDelete,
}: {
  picture?: ReactNode;
  name: string;
  labels?: ReactNode;
  back: { to: string; name: string };
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="mb-5">
      <Link to={back.to} className={buttonClass("link")}>
        ← {back.name}
      </Link>
      <div className="mt-1 flex items-start justify-between gap-6">
        <div className="flex min-w-0 items-center gap-5">
          {picture}
          <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1">
            <h1 className="min-w-0 text-[34px] tracking-[-0.03em] wrap-anywhere">{name}</h1>
            {labels}
          </div>
        </div>
        <div className="flex gap-2.5">
          <Button onClick={onEdit}>Edit</Button>
          <Button className="text-alert" onClick={onDelete}>
            Delete
          </Button>
        </div>
      </div>
    </div>
  );
}

/** The details of a record: each name with its value, or a dash when it is empty. */
export function Details({ items }: { items: [name: string, value: ReactNode][] }) {
  return (
    <dl className="grid gap-3.5">
      {items.map(([name, value]) => (
        <div key={name}>
          <dt className="text-[13.5px] text-soft">{name}</dt>
          <dd className="wrap-anywhere whitespace-pre-wrap">{value || <Dash />}</dd>
        </div>
      ))}
    </dl>
  );
}

export const Dash = () => (
  <span className="text-soft">
    <span aria-hidden="true">–</span>
    <span className="sr-only">Empty</span>
  </span>
);

/** A link to another record, or a dash. */
export const RecordLink = ({ to, name, className = "" }: { to: string; name: string | null; className?: string }) =>
  name === null ? (
    <Dash />
  ) : (
    <Link to={to} title={name} className={`font-semibold text-link hover:underline ${className}`}>
      {name}
    </Link>
  );

export const OutsideLink = ({ href, text }: { href: string; text: string }) => (
  <a href={href} title={text} target="_blank" rel="noreferrer" className="text-link hover:underline">
    {text}
  </a>
);
