import { BadgeCheck, IdCard, ShieldCheck, UserCheck, type LucideIcon } from "lucide-react";
import type { Pro } from "@/lib/data";

// Only the checks this pro has passed. Trades with a register show the
// licence; home help shows the background check.
export function VerifiedBadges({ pro, compact = false }: { pro: Pro; compact?: boolean }) {
  const items: { icon: LucideIcon; label: string }[] = [];
  if (pro.licence) items.push({ icon: BadgeCheck, label: compact ? "Licence checked" : pro.licence });
  if (pro.insuredFor) items.push({ icon: ShieldCheck, label: compact ? "Insured" : `Insured: ${pro.insuredFor}` });
  if (pro.backgroundChecked) items.push({ icon: UserCheck, label: "Background checked" });
  items.push({ icon: IdCard, label: "ID verified" });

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
