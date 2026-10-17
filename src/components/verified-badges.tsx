import { BadgeCheck, IdCard, ShieldCheck, UserCheck, type LucideIcon } from "lucide-react";
import type { BusinessChecks } from "@/lib/types";

type Checked = { checks: BusinessChecks; licence: string; insuredFor: string };

// Only the checks the LekkerFix team has confirmed for this business. Trades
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
        <li
          key={label}
          className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800"
        >
          <Icon className="size-3.5 shrink-0" />
          {label}
        </li>
      ))}
    </ul>
  );
}
