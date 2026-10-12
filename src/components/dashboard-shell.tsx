import type { ReactNode } from "react";
import { LogOut } from "lucide-react";
import { logOut } from "@/app/auth/actions";
import { DashboardNav, type NavItem } from "./dashboard-nav";

// The frame for the business and admin areas: a side menu (a scrolling row
// on phones) and the page beside it.
export function DashboardShell({ title, nav, children }: { title: string; nav: NavItem[]; children: ReactNode }) {
  return (
    <div className="min-h-[70vh] bg-canvas">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 sm:py-10 lg:grid-cols-[13rem_1fr] lg:gap-10">
        <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <p className="px-1 text-xs font-semibold uppercase tracking-wider text-ink-soft lg:px-3">{title}</p>
          <DashboardNav items={nav} />
          <form action={logOut} className="hidden lg:block">
            <button
              type="submit"
              className="mt-4 flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ink-soft hover:bg-white hover:text-ink"
            >
              <LogOut className="size-4" /> Log out
            </button>
          </form>
        </aside>
        <div className="min-w-0">{children}</div>
      </div>
      <form action={logOut} className="mx-auto max-w-6xl px-4 pb-10 lg:hidden">
        <button type="submit" className="inline-flex items-center gap-2 text-sm font-medium text-ink-soft hover:text-ink">
          <LogOut className="size-4" /> Log out
        </button>
      </form>
    </div>
  );
}

// A page's title row inside a dashboard.
export function DashboardHeading({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight [overflow-wrap:anywhere] sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-ink-soft">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

// A white card for a dashboard section.
export function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-3xl bg-white p-5 ring-1 ring-line sm:p-6 ${className}`}>{children}</section>;
}

export function DashboardLoading() {
  return (
    <div className="space-y-4" aria-hidden>
      <div className="h-9 w-56 animate-pulse rounded-xl bg-white" />
      <div className="h-40 animate-pulse rounded-3xl bg-white" />
      <div className="h-64 animate-pulse rounded-3xl bg-white" />
    </div>
  );
}
