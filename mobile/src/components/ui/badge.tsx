import type { ReactNode } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import { colors, radii } from "@/lib/theme";
import { Text } from "./text";

export type BadgeTone = "neutral" | "brand" | "success" | "warning" | "danger" | "info" | "dark";

const tones: Record<BadgeTone, { bg: string; text: string; border?: string }> = {
  neutral: { bg: colors.canvas, text: colors.inkSoft, border: colors.line },
  brand: { bg: colors.brand50, text: colors.brand700, border: colors.brand200 },
  success: { bg: colors.emerald50, text: colors.emerald800 },
  warning: { bg: colors.amber50, text: colors.amber800 },
  danger: { bg: colors.red50, text: colors.red700 },
  info: { bg: colors.sky100, text: colors.sky900 },
  dark: { bg: colors.ink, text: colors.white },
};

// A small rounded label, such as a status ("Booked") or "Emergency call-outs".
export function Badge({
  children,
  tone = "neutral",
  icon: Icon,
  style,
}: {
  children: ReactNode;
  tone?: BadgeTone;
  icon?: LucideIcon;
  style?: StyleProp<ViewStyle>;
}) {
  const t = tones[tone];
  return (
    <View
      style={[
        {
          flexDirection: "row",
          alignItems: "center",
          alignSelf: "flex-start",
          gap: 4,
          paddingHorizontal: 10,
          paddingVertical: 2,
          borderRadius: radii.full,
          backgroundColor: t.bg,
          borderWidth: t.border ? 1 : 0,
          borderColor: t.border,
        },
        style,
      ]}
    >
      {Icon ? <Icon size={14} color={t.text} /> : null}
      <Text size="xs" weight="medium" style={{ color: t.text }}>
        {children}
      </Text>
    </View>
  );
}
