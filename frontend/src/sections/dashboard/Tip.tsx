import { Tooltip } from "radix-ui";
import type { ReactNode } from "react";
import { Numbers } from "../../shared/Numbers";

export const TIP = "z-20 rounded-lg bg-ink px-2.5 py-[7px] text-[13px] text-on-ink";

/** Exact figures when pointing at something, or reaching it with the keyboard. */
export function Tip({ text, children }: { text: string; children: ReactNode }) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content sideOffset={6} className={TIP}>
          <Numbers text={text} />
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
