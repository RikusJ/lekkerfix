import type { ReactNode } from "react";
import { LogOut } from "lucide-react";
import { logOut } from "@/app/auth/actions";
import { AccountMenu } from "./account-menu";
import { DashboardNav, DashboardTabBar, type NavItem } from "./dashboard-nav";
import { Logo } from "./logo";
import { buttonClass } from "./ui/button-styles";

// The frame for signed-in areas: a menu (two columns of tabs on a phone, or
// with tabBar a bar along the bottom like the app's; a side menu on a
// desktop) and the page beside it.
//   dashboard (business and admin): its own slim header with the logo, the
//     area's name and an Account menu with Log out, in place of the public
//     header and footer, and a slightly denser scale (17px text, 48px
//     inputs).
//   account (a customer's pages): sits under the public header, at the
//     customer pages' 18px, with Log out under the menu.
export function DashboardShell({
  title,
  nav,
  children,
  variant = "dashboard",
  tabBar = false,
}: {
  title: string;
  nav: NavItem[];
  children: ReactNode;
  variant?: "dashboard" | "account";
  tabBar?: boolean;
}) {
  const dashboard = variant === "dashboard";
  return (
    <div
      data-dashboard={dashboard ? "" : undefined}
      data-density={dashboard ? "compact" : undefined}
      className={`min-h-[70vh] ${dashboard ? "text-body-sm" : ""}`}
    >
      {dashboard && (
        <header className="sticky top-0 z-30 bg-cocoa text-on-dark focus-on-dark">
          <a href="#content" className="skip-link">
            Skip to content
          </a>
          <div className="mx-auto flex min-h-16 w-full max-w-[1200px] items-center gap-3 px-4 sm:px-6 lg:px-10">
            <Logo light compact />
            <span className="h-7 w-px shrink-0 bg-on-dark-soft/40" aria-hidden />
            {/* Wraps rather than being cut short beside the Account button on
                a narrow phone. */}
            <p className="min-w-0 text-lg leading-snug font-bold">{title}</p>
            <AccountMenu />
          </div>
        </header>
      )}
      <div
        className={`mx-auto grid w-full max-w-[1200px] gap-6 px-4 py-5 sm:px-6 sm:py-8 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-10 lg:px-10 lg:py-10 ${tabBar ? "max-lg:pb-28" : ""}`}
      >
        <aside className={`min-w-0 lg:sticky lg:top-24 lg:self-start ${tabBar ? "max-lg:hidden" : ""}`}>
          {!dashboard && <p className="mb-3 text-lg font-bold">{title}</p>}
          <DashboardNav items={nav} label={`${title} menu`} />
          {!dashboard && (
            <form action={logOut} className="mt-3">
              <button type="submit" className={buttonClass({ variant: "tertiary", className: "gap-2" })}>
                <LogOut aria-hidden /> Log out
              </button>
            </form>
          )}
        </aside>
        <div id="content" tabIndex={-1} className="min-w-0 outline-none">
          {children}
        </div>
      </div>
      {tabBar && <DashboardTabBar items={nav} label={`${title} menu`} />}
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
        <h1 className="text-[1.75rem] font-extrabold leading-tight [overflow-wrap:anywhere] sm:text-[2rem]">{title}</h1>
        {subtitle && <p className="mt-1.5 text-ink-soft">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

// A white card for a dashboard section.
export function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-card border border-line bg-white p-5 shadow-card sm:p-6 ${className}`}>{children}</section>;
}

export function DashboardLoading() {
  return (
    <div className="space-y-4" aria-hidden>
      <div className="h-9 w-56 animate-pulse rounded-input bg-sand" />
      <div className="h-40 animate-pulse rounded-card bg-white" />
      <div className="h-64 animate-pulse rounded-card bg-white" />
    </div>
  );
}
