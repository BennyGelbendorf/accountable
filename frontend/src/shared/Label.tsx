import type { ReactNode } from "react";

/** A small colored label. It always has words, so color is never the only signal. */
export function Label({ fill, light = false, children }: { fill: string; light?: boolean; children: ReactNode }) {
  return (
    <span
      className={`inline-block rounded-[6px] px-2 py-0.5 text-[12.5px] font-semibold whitespace-nowrap ${light ? "text-white" : "text-ink"}`}
      style={{ background: fill }}
    >
      {children}
    </span>
  );
}
