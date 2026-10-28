// Where the header, the phone menu and the footer point. The home page's
// sections carry the ids #how-it-works, #services and #trust.
import { site } from "@/lib/config";
import { requestHref } from "@/lib/urls";

// There is no help page yet, so Help is the support email.
export const helpHref = `mailto:${site.supportEmail}`;

export const emergencyHref = requestHref({ urgency: "emergency" });

export type SiteLink = { href: string; label: string };

// The Menu's rows, in this order.
export const menuNav: SiteLink[] = [
  { href: "/", label: "Home" },
  { href: "/pros", label: "Find a business" },
  { href: "/#how-it-works", label: "How it works" },
  { href: "/for-pros", label: "For businesses" },
  { href: helpHref, label: "Help" },
];
