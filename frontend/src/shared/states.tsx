import type { ReactNode } from "react";
import { ApiError } from "../api/client";
import { Button } from "./Button";
import { NotFound } from "./NotFound";

/** What goes here, and how to add the first one. */
export function EmptyState({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="grid justify-items-center px-6 py-14 text-center">
      <p className="font-serif text-[32px] leading-tight">{title}</p>
      <p className="mt-2 max-w-[46ch] text-balance text-soft">{text}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function FailedState({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <div role="alert" className="grid justify-items-center rounded-[18px] bg-panel px-6 py-14 text-center">
      <p className="text-[19px] font-semibold">This couldn't be loaded</p>
      <p className="mt-1.5 mb-5 max-w-[52ch] text-soft">
        {error instanceof Error ? error.message : "Something went wrong."}
      </p>
      <Button look="primary" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}

/** A placeholder in the shape of what is loading. */
export const Block = ({ className = "" }: { className?: string }) => (
  <div className={`animate-pulse rounded-[10px] bg-field motion-reduce:animate-none ${className}`} />
);

export function Loading({ children }: { children: ReactNode }) {
  return (
    <div role="status">
      <span className="sr-only">Loading</span>
      {children}
    </div>
  );
}

type Query<T> = { data: T | undefined; error: unknown; refetch: () => unknown };

/** Shows a placeholder while loading, a way to try again after a failure, and otherwise the content. */
export function Loaded<T>({
  query,
  placeholder,
  missing,
  children,
}: {
  query: Query<T>;
  placeholder: ReactNode;
  /** For a record's page: what to say when it doesn't exist. */
  missing?: { what: string; to: string; back: string };
  children: (data: T) => ReactNode;
}) {
  const { data, error } = query;
  // 404: deleted. 422: the address isn't a number.
  if (missing && error instanceof ApiError && [404, 422].includes(error.status)) return <NotFound {...missing} />;
  if (data !== undefined) return children(data);
  if (error) return <FailedState error={error} onRetry={() => void query.refetch()} />;
  return <Loading>{placeholder}</Loading>;
}

export const RecordPlaceholder = () => (
  <>
    <Block className="mb-5 h-10 w-80" />
    <div className="grid grid-cols-[1fr_2fr] gap-3.5">
      <Block className="h-72 rounded-[18px]!" />
      <Block className="h-72 rounded-[18px]!" />
    </div>
  </>
);
