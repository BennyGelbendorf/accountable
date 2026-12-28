import type { ReactNode } from "react";
import { NavLink } from "react-router";

const LINKS = [
  { to: "/", name: "Dashboard", icon: "M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z" },
  { to: "/organizations", name: "Organizations", icon: "M4 21V4h10v17M14 9h6v12M2 21h20M8 8h2M8 12h2M8 16h2" },
  { to: "/contacts", name: "Contacts", icon: "M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.5-6 8-6s8 2 8 6" },
  { to: "/deals", name: "Deals", icon: "M3 8h18v12H3zM9 8V4h6v4M3 13h18" },
  { to: "/pipeline", name: "Pipeline", icon: "M4 4h4v16H4zM10 4h4v11h-4zM16 4h4v7h-4z" },
];

/** The fixed panel on the left, with the app's name. */
export function GreenPanel({ children }: { children?: ReactNode }) {
  return (
    <aside className="on-green sticky top-0 h-screen py-3 pl-3">
      <div className="flex h-full flex-col rounded-[20px] bg-green text-midnight px-2.5 pt-[22px] pb-3.5">
        <div className="px-2.5 pb-[26px] text-[22px] font-bold tracking-[-0.03em]">Accountable</div>
        {children}
      </div>
    </aside>
  );
}

/** The sections. `children` sits at the bottom of the panel. */
export function Navigation({ children }: { children?: ReactNode }) {
  return (
    <GreenPanel>
      <nav aria-label="Main">
        {LINKS.map(({ to, name, icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            className={({ isActive }) =>
              `flex items-center gap-2.5 rounded-[10px] p-2.5 font-semibold ${isActive ? "bg-midnight text-white" : "hover:bg-midnight/10"}`
            }
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinejoin="round"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d={icon} />
            </svg>
            {name}
          </NavLink>
        ))}
      </nav>
      <div className="mt-auto">{children}</div>
    </GreenPanel>
  );
}
