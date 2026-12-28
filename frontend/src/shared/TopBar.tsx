import type { ReactNode } from "react";
import { SearchBox } from "./SearchBox";

/** Above every page. `children` sits at the right. The pipeline's height allows for this one's. */
export const TopBar = ({ children }: { children?: ReactNode }) => (
  <header className="flex h-[58px] items-end justify-between gap-6 px-6">
    <SearchBox />
    {children}
  </header>
);
