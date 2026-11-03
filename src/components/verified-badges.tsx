import { BadgeCheck, IdCard, ShieldCheck, UserCheck, type LucideIcon } from "lucide-react";
import { Badge } from "./ui/badge";
import type { BusinessChecks } from "@/lib/types";

type Checked = { checks: BusinessChecks; licence: string; insuredFor: string };

// Only the checks the LekkerFix team has confirmed for this business, each
// with the brass seal. Trades
// with a register show the licence; home help shows the background check.
export function VerifiedBadges({ business, compact = false }: { business: Checked; compact?: boolean }) {
  const { checks, licence, insuredFor } = business;
  const items: { icon: LucideIcon; label: string }[] = [];
  if (checks.licence) items.push({ icon: BadgeCheck, label: compact || !licence ? "Licence checked" : licence });
  if (checks.insurance) items.push({ icon: ShieldCheck, label: compact || !insuredFor ? "Insured" : `Insured: ${insuredFor}` });
  if (checks.background) items.push({ icon: UserCheck, label: "Background checked" });
  if (checks.id) items.push({ icon: IdCard, label: "ID verified" });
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
