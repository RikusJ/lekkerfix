import type { ReactNode } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import { CircleAlert, CircleCheck, Info, TriangleAlert, type LucideIcon } from "lucide-react-native";
import { colors, radii } from "@/lib/theme";
import { Text } from "./text";

export type NoticeTone = "info" | "success" | "warning" | "error";

const tones: Record<NoticeTone, { bg: string; text: string; icon: LucideIcon }> = {
  info: { bg: colors.canvas, text: colors.ink, icon: Info },
  success: { bg: colors.emerald50, text: colors.emerald800, icon: CircleCheck },
  warning: { bg: colors.amber50, text: colors.amber900, icon: TriangleAlert },
  error: { bg: colors.red50, text: colors.red800, icon: CircleAlert },
};

// A message in a tinted box, like the website's <FormMessage>: errors above
// a form's button, "Quote sent", "Waiting for approval".
export function Notice({
  tone = "info",
  title,
  children,
  icon,
  action,
  style,
}: {
  tone?: NoticeTone;
  title?: string;
  children?: ReactNode;
  icon?: LucideIcon;
  action?: ReactNode; // such as a small Button
  style?: StyleProp<ViewStyle>;
}) {
  const t = tones[tone];
  const Icon = icon ?? t.icon;
  return (
    <View
      accessibilityRole={tone === "error" ? "alert" : "summary"}
      accessibilityLiveRegion={tone === "error" ? "assertive" : "polite"}
      style={[{ flexDirection: "row", alignItems: "flex-start", gap: 8, borderRadius: radii["2xl"], backgroundColor: t.bg, paddingHorizontal: 16, paddingVertical: 12 }, style]}
    >
      <View style={{ paddingTop: 2 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Icon size={16} color={t.text} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
        {title ? (
          <Text size="sm" weight="semibold" style={{ color: t.text }}>
            {title}
          </Text>
        ) : null}
        {typeof children === "string" ? (
          <Text size="sm" style={{ color: t.text }}>
            {children}
          </Text>
        ) : (
          children
        )}
        {action ? <View style={{ marginTop: 6 }}>{action}</View> : null}
      </View>
    </View>
  );
}
