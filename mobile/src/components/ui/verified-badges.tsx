import { View } from "react-native";
import { BadgeCheck, IdCard, ShieldCheck, UserCheck, type LucideIcon } from "lucide-react-native";
import type { BusinessChecks } from "@shared/types";
import { colors, radii } from "@/lib/theme";
import { Text } from "./text";

type Checked = { checks: BusinessChecks; licence: string; insuredFor: string };

// Only the checks the LekkerFix team has confirmed for this business, like
// src/components/verified-badges.tsx. Trades with a register show the
// licence; home help shows the background check.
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
      {items.map(({ icon: Icon, label }) => (
        <View
          key={label}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            paddingHorizontal: 10,
            paddingVertical: 4,
            borderRadius: radii.full,
            backgroundColor: colors.emerald50,
            maxWidth: "100%",
          }}
        >
          <Icon size={14} color={colors.emerald800} />
          <Text size="xs" weight="medium" style={{ color: colors.emerald800, flexShrink: 1 }}>
            {label}
          </Text>
        </View>
      ))}
    </View>
  );
}
