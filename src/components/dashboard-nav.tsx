"use client";

import { Suspense, useEffect, useId, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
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

// The business area's menu on a phone: a bar along the bottom of the screen
// with the first `keep` items and More, which opens the rest above it. Like
// the app's tab bar: the current item gets a pale green box behind its icon
// and a bold name, so it never relies on colour. Hidden on wide screens,
// where the side menu shows.
export function DashboardTabBar({ items, label, keep = 4 }: { items: NavItem[]; label?: string; keep?: number }) {
  return (
    <Suspense fallback={<TabBar items={items} label={label} keep={keep} pathname="" />}>
      <CurrentTabBar items={items} label={label} keep={keep} />
    </Suspense>
  );
}

function CurrentTabBar({ items, label, keep }: { items: NavItem[]; label?: string; keep: number }) {
  return <TabBar items={items} label={label} keep={keep} pathname={usePathname()} />;
}

function isCurrent(item: NavItem, pathname: string) {
  return item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
}

const tabClass = "flex min-h-16 w-full min-w-0 flex-col items-center justify-center gap-0.5 px-0.5 pb-1.5 pt-2 text-center leading-tight";

function TabFace({ icon, label, active }: { icon: ReactNode; label: string; active: boolean }) {
  return (
    <>
      <span
        aria-hidden
        className={`grid h-8 w-14 place-items-center rounded-input [&_svg]:size-6 ${active ? "bg-brand-100 text-brand-700 [&_svg]:stroke-[2.4]" : "text-ink-soft"}`}
      >
        {icon}
      </span>
      <span className={`max-w-full text-[1rem] tracking-[-0.01em] [overflow-wrap:anywhere] ${active ? "font-bold text-ink" : "font-medium text-ink-soft"}`}>
        {label}
      </span>
    </>
  );
}

function TabBar({ items, label, keep, pathname }: { items: NavItem[]; label?: string; keep: number; pathname: string }) {
  const shown = items.length > keep + 1 ? items.slice(0, keep) : items;
  const rest = items.slice(shown.length);
  const restCurrent = rest.some((item) => isCurrent(item, pathname));
  const [open, setOpen] = useState(false);
  const [openedAt, setOpenedAt] = useState(pathname);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const panelId = useId();

  // Going to another page closes the list.
  if (open && openedAt !== pathname) setOpen(false);

  useEffect(() => {
    if (!open) return;
    panel.current?.querySelector<HTMLElement>("a")?.focus();
    function onKey(e: globalThis.KeyboardEvent) {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    }
    function onPointer(e: PointerEvent) {
      const target = e.target as Node;
      if (!panel.current?.contains(target) && !button.current?.contains(target)) setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  return (
    <nav
      aria-label={label}
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgb(31_42_48/0.06)] lg:hidden"
    >
      {rest.length > 0 && (
        <div ref={panel} id={panelId} hidden={!open} className="absolute inset-x-0 bottom-full border-t border-line bg-white px-4 py-2 shadow-[0_-8px_24px_rgb(31_42_48/0.12)]">
          <ul className="mx-auto max-w-[40rem] divide-y divide-line">
            {rest.map((item) => {
              const active = isCurrent(item, pathname);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setOpen(false)}
                    className={`flex min-h-14 items-center gap-3 border-l-4 pl-3 text-lg [&_svg]:size-6 [&_svg]:shrink-0 ${active ? "border-brand-600 font-bold text-ink [&_svg]:text-brand-700" : "border-transparent font-semibold text-ink [&_svg]:text-ink-soft"}`}
                  >
                    {item.icon}
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <ul className="mx-auto flex max-w-[40rem]">
        {shown.map((item) => {
          const active = isCurrent(item, pathname);
          return (
            <li key={item.href} className="min-w-0 flex-1">
              <Link href={item.href} aria-current={active ? "page" : undefined} className={tabClass}>
                <TabFace icon={item.icon} label={item.label} active={active} />
              </Link>
            </li>
          );
        })}
        {rest.length > 0 && (
          <li className="min-w-0 flex-1">
            <button
              ref={button}
              type="button"
              aria-expanded={open}
              aria-controls={panelId}
              onClick={() => {
                setOpenedAt(pathname);
                setOpen((o) => !o);
              }}
              className={`${tabClass} cursor-pointer`}
            >
              <TabFace icon={open ? <X /> : <Menu />} label="More" active={open || restCurrent} />
              {restCurrent && !open && (
                <span className="sr-only">, now on {rest.find((item) => isCurrent(item, pathname))?.label}</span>
              )}
            </button>
          </li>
        )}
      </ul>
    </nav>
  );
}
