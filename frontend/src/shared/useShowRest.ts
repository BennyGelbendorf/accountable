import { useDeferredValue } from "react";

/**
 * False the first time something is drawn, and true a moment later. A long list can draw what fits in
 * the window at once, then the rest without holding up clicks or typing.
 */
export const useShowRest = () => useDeferredValue(true, false);
