"use client";

import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export type NavItem = { href: string; label: string; icon: ReactNode; exact?: boolean };

// Which item is current depends on the path, only known at request time on
// some pages, so the menu shows with nothing highlighted until then.
export function DashboardNav({ items, label }: { items: NavItem[]; label?: string }) {
  return (
    <Suspense fallback={<NavList items={items} label={label} pathname="" />}>
      <CurrentNav items={items} label={label} />
    </Suspense>
  );
}

function CurrentNav({ items, label }: { items: NavItem[]; label?: string }) {
  return <NavList items={items} label={label} pathname={usePathname()} />;
}

// Two columns of big tabs on a phone (nothing hides off the edge), a row on
// a tablet and a side menu on a desktop.
function NavList({ items, label, pathname }: { items: NavItem[]; label?: string; pathname: string }) {
  return (
    <nav aria-label={label}>
      <ul className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap lg:flex-col lg:gap-1">
        {items.map((item) => {
          const active = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <li key={item.href} className="min-w-0">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-12 items-center gap-2.5 rounded-input border-2 px-3.5 py-2 text-[1.0625rem] leading-tight transition [&_svg]:size-[1.375rem] [&_svg]:shrink-0 ${
                  active
                    ? "border-brand-600 bg-brand-100 font-bold text-ink [&_svg]:text-brand-700"
                    : "border-transparent font-semibold text-ink max-lg:border-line max-lg:bg-white hover:bg-white hover:text-ink lg:hover:border-line [&_svg]:text-ink-soft"
                }`}
              >
                {item.icon}
                <span className="min-w-0 [overflow-wrap:anywhere]">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
