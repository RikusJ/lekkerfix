import type { ReactNode } from "react";
import type { Metadata } from "next";
import { Building2, CreditCard, Flag, Inbox, LayoutDashboard, Shapes, Users } from "lucide-react";
import { DashboardShell } from "@/components/dashboard-shell";
import type { NavItem } from "@/components/dashboard-nav";

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

const nav: NavItem[] = [
  { href: "/admin", label: "Overview", icon: <LayoutDashboard />, exact: true },
  { href: "/admin/businesses", label: "Businesses", icon: <Building2 /> },
  { href: "/admin/requests", label: "Requests", icon: <Inbox /> },
  { href: "/admin/complaints", label: "Complaints", icon: <Flag /> },
  { href: "/admin/services", label: "Services", icon: <Shapes /> },
  { href: "/admin/accounts", label: "Accounts", icon: <Users /> },
  { href: "/admin/subscriptions", label: "Subscriptions", icon: <CreditCard /> },
];

// Static frame: each page checks the session itself, inside loading.tsx's
// boundary, so the menu shows straight away.
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <DashboardShell title="Admin" nav={nav}>
      {children}
    </DashboardShell>
  );
}
