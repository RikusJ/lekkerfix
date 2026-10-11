import { BadgeCheck, ShieldCheck, IdCard } from "lucide-react";
import type { Pro } from "@/lib/data";

export function VerifiedBadges({ pro, compact = false }: { pro: Pro; compact?: boolean }) {
  const items = [
    { icon: BadgeCheck, label: compact ? "Licence checked" : pro.licence },
    { icon: ShieldCheck, label: compact ? "Insured" : `Insured: ${pro.insuredFor}` },
    { icon: IdCard, label: "ID verified" },
  ];
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map(({ icon: Icon, label }) => (
        <li
          key={label}
          className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800"
        >
          <Icon className="size-3.5" />
          {label}
        </li>
      ))}
    </ul>
  );
}
