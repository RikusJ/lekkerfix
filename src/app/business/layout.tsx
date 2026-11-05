import type { ReactNode } from "react";
import type { Metadata } from "next";
import { CalendarDays, CreditCard, Images, Inbox, LayoutDashboard, Store, Tag } from "lucide-react";
import { DashboardShell } from "@/components/dashboard-shell";

export const metadata: Metadata = {
  title: "Your business",
  robots: { index: false },
};

// No session read here, so the menu shows straight away. Each page checks
// who is signed in behind its loading.tsx.
export default function BusinessLayout({ children }: { children: ReactNode }) {
  return (
    <DashboardShell
      title="Your business"
      tabBar
      nav={[
        { href: "/business", label: "Overview", icon: <LayoutDashboard />, exact: true },
        { href: "/business/requests", label: "Requests", icon: <Inbox /> },
        { href: "/business/schedule", label: "Schedule", icon: <CalendarDays /> },
        { href: "/business/services", label: "Services", icon: <Tag /> },
        { href: "/business/photos", label: "Photos", icon: <Images /> },
        { href: "/business/profile", label: "Profile", icon: <Store /> },
        { href: "/business/subscription", label: "Subscription", icon: <CreditCard /> },
      ]}
    >
      {children}
    </DashboardShell>
  );
}
