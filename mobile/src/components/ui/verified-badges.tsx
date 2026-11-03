import { View } from "react-native";
import { BadgeCheck, IdCard, ShieldCheck, UserCheck, type LucideIcon } from "lucide-react-native";
import type { BusinessChecks } from "@shared/types";
import { colors, radii } from "@/lib/theme";
import { Badge } from "./badge";
import { Text } from "./text";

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

// The checks as lines with the brass seal, like a ledger: the business's
// page (the website's <CheckLedger>).
export function CheckLedger({ business }: { business: Checked }) {
  const { checks, licence, insuredFor } = business;
  const items: { icon: LucideIcon; label: string }[] = [];
  if (checks.licence) items.push({ icon: BadgeCheck, label: licence || "Licence checked" });
  if (checks.insurance) items.push({ icon: ShieldCheck, label: insuredFor ? `Insured: ${insuredFor}` : "Insured" });
  if (checks.background) items.push({ icon: UserCheck, label: "Background checked" });
  if (checks.id) items.push({ icon: IdCard, label: "ID verified" });
  if (!items.length) return null;
  return (
    <View accessibilityRole="list" style={{ borderWidth: 1, borderColor: colors.line, borderRadius: radii.card, backgroundColor: colors.white }}>
      {items.map(({ icon: Icon, label }, i) => (
        <View
          key={label}
          style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}
        >
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Icon size={24} color={colors.brass} strokeWidth={2.25} />
          </View>
          <Text size="lg" weight="semibold" style={{ flex: 1, minWidth: 0 }}>
            {label}
          </Text>
        </View>
      ))}
    </View>
  );
}
