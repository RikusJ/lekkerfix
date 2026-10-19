import type { ReactNode } from "react";
import { ClipboardList, UserRound } from "lucide-react";
import { DashboardShell } from "./dashboard-shell";
import type { NavItem } from "./dashboard-nav";

const nav: NavItem[] = [
  { href: "/my-requests", label: "My requests", icon: <ClipboardList aria-hidden /> },
  { href: "/account", label: "My details", icon: <UserRound aria-hidden />, exact: true },
];

// The frame for a customer's own pages (/my-requests and /account): under
// the public header and footer, with the two pages as a menu and Log out
// under it. Each page wraps itself in it; /account/password and
// /account/delete are AuthShell pages, so there's no layout file.
export function CustomerShell({ children }: { children: ReactNode }) {
  return (
    <DashboardShell title="My account" nav={nav} variant="account">
      {children}
    </DashboardShell>
  );
}
