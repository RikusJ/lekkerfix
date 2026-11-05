import type { ComponentProps, ReactNode } from "react";
import Link from "next/link";
import { Check } from "lucide-react";

// Choices such as Morning or Afternoon, and filters: rounded rectangles (so
// they never look like buttons), 48px tall. One selected style everywhere:
// a 2px blue edge, a pale blue fill and a check mark.

export function chipClass(selected: boolean, className = "") {
  return [
    "inline-flex min-h-12 shrink-0 cursor-pointer items-center gap-2 rounded-input py-2 text-left text-[1.0625rem] font-semibold leading-tight text-ink transition [&_svg]:size-5 [&_svg]:shrink-0",
    selected ? "border-2 border-brand-600 bg-brand-50 pl-3 pr-4 text-heading" : "border-[1.5px] border-control bg-white px-4 hover:border-heading hover:bg-brand-50",
    className,
  ]
    .filter(Boolean)
    .join(" ");
}

function Content({ selected, icon, children }: { selected: boolean; icon?: ReactNode; children: ReactNode }) {
  return (
    <>
      {selected ? <Check className="text-brand-700" strokeWidth={2.75} aria-hidden /> : icon}
      {children}
    </>
  );
}

// A toggle button (aria-pressed). For one-of-several choices pass
// role="radio"; it then says aria-checked instead.
export function Chip({
  selected = false,
  icon,
  className,
  children,
  role,
  ...props
}: { selected?: boolean; icon?: ReactNode } & ComponentProps<"button">) {
  const state = role === "radio" ? { "aria-checked": selected } : { "aria-pressed": selected };
  return (
    <button type="button" role={role} {...state} className={chipClass(selected, className)} {...props}>
      <Content selected={selected} icon={icon}>
        {children}
      </Content>
    </button>
  );
}

// A filter that is a link (it changes the URL), marked aria-current.
export function ChipLink({
  selected = false,
  icon,
  className,
  children,
  ...props
}: { selected?: boolean; icon?: ReactNode } & ComponentProps<typeof Link>) {
  return (
    <Link aria-current={selected ? "true" : undefined} className={chipClass(selected, className)} {...props}>
      <Content selected={selected} icon={icon}>
        {children}
      </Content>
    </Link>
  );
}
