import { BadgeCheck, IdCard, ShieldCheck, UserCheck, type LucideIcon } from "lucide-react";
import { Badge } from "./ui/badge";
import type { BusinessChecks } from "@/lib/types";

type Checked = { checks: BusinessChecks; licence: string; insuredFor: string };

// Only the checks the LekkerFix team has confirmed for this business. Trades
// with a register show the licence; home help shows the background check.
// compact gives the short names ("Licence checked", "Insured").
export function businessChecks({ checks, licence, insuredFor }: Checked, compact = false) {
  const items: { icon: LucideIcon; label: string }[] = [];
  if (checks.licence) items.push({ icon: BadgeCheck, label: compact || !licence ? "Licence checked" : licence });
  if (checks.insurance) items.push({ icon: ShieldCheck, label: compact || !insuredFor ? "Insured" : `Insured: ${insuredFor}` });
  if (checks.background) items.push({ icon: UserCheck, label: "Background checked" });
  if (checks.id) items.push({ icon: IdCard, label: "ID verified" });
  return items;
}

// The checks as badges, each with the brass seal.
export function VerifiedBadges({ business, compact = false }: { business: Checked; compact?: boolean }) {
  const items = businessChecks(business, compact);
  if (!items.length) return null;

  return (
    <ul className="flex flex-wrap gap-2">
      {items.map(({ icon: Icon, label }) => (
        <li key={label} className="max-w-full">
          <Badge tone="seal" icon={<Icon aria-hidden />}>
            {label}
          </Badge>
        </li>
      ))}
    </ul>
  );
}

// The checks as a list of lines with the brass seal, like a ledger: on a
// business's page and in the home page's example.
export function CheckLedger({ business, className = "" }: { business: Checked; className?: string }) {
  const items = businessChecks(business);
  if (!items.length) return null;
  return (
    <ul className={`divide-y divide-line rounded-card border border-line bg-white ${className}`}>
      {items.map(({ icon: Icon, label }) => (
        <li key={label} className="flex items-center gap-3 px-4 py-3">
          <Icon className="size-6 shrink-0 text-brass" strokeWidth={2.25} aria-hidden />
          <span className="min-w-0 font-semibold [overflow-wrap:anywhere]">{label}</span>
        </li>
      ))}
    </ul>
  );
}
