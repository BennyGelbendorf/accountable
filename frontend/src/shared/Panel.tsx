import type { ReactNode } from "react";

/** A white rounded box with a heading. */
export function Panel({
  title,
  action,
  className = "",
  children,
}: {
  title: string;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section aria-label={title} className={`min-w-0 rounded-[18px] bg-white px-[22px] py-5 ${className}`}>
      <div className="mb-3.5 flex items-center justify-between gap-4">
        <h2 className="text-[19px]">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
