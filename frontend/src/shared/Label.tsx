import type { ReactNode } from "react";

/** A small colored label. It always has words, so color is never the only signal. */
export function Label({
  fill,
  text = "text-midnight",
  children,
}: {
  fill: string;
  text?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-block rounded-[6px] px-2 py-0.5 text-[12.5px] font-semibold whitespace-nowrap ${text}`}
      style={{ background: fill }}
    >
      {children}
    </span>
  );
}
