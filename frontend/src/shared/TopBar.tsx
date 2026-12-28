import type { ReactNode } from "react";
import { SearchBox } from "./SearchBox";

/** Stays above every page. `children` sits at the right. The pipeline's height and `scroll-padding-top` allow for this one's. */
export const TopBar = ({ children }: { children?: ReactNode }) => (
  <header className="sticky top-0 z-10 flex h-[58px] bg-page items-end justify-between gap-6 px-6">
    <SearchBox />
    {children}
  </header>
);
