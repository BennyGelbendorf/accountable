import { useState } from "react";

/** For a dialog's `onCloseAutoFocus`: goes back to the button that opened it, so the keyboard carries on from there. */
export function useReturnFocus() {
  const [opener] = useState(() => document.activeElement);
  return (event: Event) => {
    event.preventDefault();
    if (opener instanceof HTMLElement) opener.focus();
  };
}
