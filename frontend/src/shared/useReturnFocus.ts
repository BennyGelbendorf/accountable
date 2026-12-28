import { useRef, useState } from "react";

/** The last button of the row beside the one that holds this element: where the keyboard goes when that row is removed. */
export function buttonBeside(element: Element | null) {
  const row = element?.closest("tr, li");
  return [row?.nextElementSibling, row?.previousElementSibling]
    .map((beside) => [...(beside?.querySelectorAll("button") ?? [])].at(-1))
    .find(Boolean);
}

/** Focuses the button, or the page when it is gone. */
export function focusOrPage(button: HTMLElement | undefined) {
  if (button?.isConnected) button.focus();
  else document.querySelector("main")?.focus({ preventScroll: true });
}

/**
 * For a dialog's `onCloseAutoFocus`: goes back to the button that opened it, so the keyboard carries on from there.
 * After `removed()` that button is going away with its record, so it goes to the one beside it, or to the page.
 */
export function useReturnFocus() {
  const [opener] = useState(() => document.activeElement);
  const [next] = useState(() => buttonBeside(opener));
  const isRemoved = useRef(false);
  return {
    removed: () => {
      isRemoved.current = true;
    },
    returnFocus: (event: Event) => {
      event.preventDefault();
      if (isRemoved.current) focusOrPage(next);
      else if (opener instanceof HTMLElement) opener.focus();
    },
  };
}
