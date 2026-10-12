"use client";

import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export type NavItem = { href: string; label: string; icon: ReactNode; exact?: boolean };

// Which item is current depends on the path, only known at request time on
// some pages, so the menu shows with nothing highlighted until then.
export function DashboardNav({ items }: { items: NavItem[] }) {
  return (
    <Suspense fallback={<NavList items={items} pathname="" />}>
      <CurrentNav items={items} />
    </Suspense>
  );
}

function CurrentNav({ items }: { items: NavItem[] }) {
  return <NavList items={items} pathname={usePathname()} />;
}

function NavList({ items, pathname }: { items: NavItem[]; pathname: string }) {
  return (
    <nav className="-mx-4 mt-2 overflow-x-auto px-4 [scrollbar-width:none] lg:mx-0 lg:overflow-visible lg:px-0">
      <ul className="flex w-max gap-1 lg:w-auto lg:flex-col">
        {items.map((item) => {
          const active = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-2.5 whitespace-nowrap rounded-xl px-3 py-2 text-sm font-medium transition [&_svg]:size-4 [&_svg]:shrink-0 ${
                  active ? "bg-white text-ink shadow-sm ring-1 ring-line" : "text-ink-soft hover:bg-white hover:text-ink"
                }`}
              >
                {item.icon}
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
