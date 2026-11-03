import { View } from "react-native";
import { BadgeCheck, IdCard, ShieldCheck, UserCheck, type LucideIcon } from "lucide-react-native";
import type { BusinessChecks } from "@shared/types";
import { Badge } from "./badge";

type Checked = { checks: BusinessChecks; licence: string; insuredFor: string };

// Only the checks the LekkerFix team has confirmed for this business, like
// src/components/verified-badges.tsx, each with the brass seal. Trades with a
// register show the licence; home help shows the background check.
export function VerifiedBadges({ business, compact = false }: { business: Checked; compact?: boolean }) {
  const { checks, licence, insuredFor } = business;
  const items: { icon: LucideIcon; label: string }[] = [];
  if (checks.licence) items.push({ icon: BadgeCheck, label: compact || !licence ? "Licence checked" : licence });
  if (checks.insurance) items.push({ icon: ShieldCheck, label: compact || !insuredFor ? "Insured" : `Insured: ${insuredFor}` });
  if (checks.background) items.push({ icon: UserCheck, label: "Background checked" });
  if (checks.id) items.push({ icon: IdCard, label: "ID verified" });
  if (!items.length) return null;

  return (
    <View accessibilityRole="list" style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {items.map(({ icon, label }) => (
        <Badge key={label} tone="check" icon={icon}>
          {label}
        </Badge>
      ))}
    </View>
  );
}
