import type { ReactNode } from "react";
import { cardClass } from "./card";

// "Nothing here yet": a light blue icon tile, a short heading that says what is
// missing, one line on what happens next, and the action that fixes it.
export function EmptyState({
  icon,
  title,
  children,
  actions,
  headingLevel = 2,
  className = "",
}: {
  icon?: ReactNode;
  title: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
  headingLevel?: 2 | 3;
  className?: string;
}) {
  const Heading = headingLevel === 3 ? "h3" : "h2";
  return (
    <div className={cardClass({ padding: "lg", className: `flex flex-col items-center py-10 text-center sm:py-12 ${className}` })}>
      {icon && (
        <span className="grid size-14 place-items-center rounded-card bg-brand-100 text-brand-700 [&_svg]:size-7" aria-hidden>
          {icon}
        </span>
      )}
      <Heading className={`heading-3 ${icon ? "mt-4" : ""}`}>{title}</Heading>
      {children && <div className="mt-2 max-w-[32em] text-ink-soft">{children}</div>}
      {actions && <div className="mt-6 flex flex-wrap justify-center gap-3">{actions}</div>}
    </div>
  );
}
