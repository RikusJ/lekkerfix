import type { ReactNode } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import { CircleAlert, CircleCheck, Info, Smartphone, TriangleAlert, type LucideIcon } from "lucide-react-native";
import { colors, radii } from "@/lib/theme";
import { Text } from "./text";

// info, success, warning and error are the message tones (errors above a
// form's button, "Request accepted", "Waiting for approval"); warning is
// amber. leaf, peach, sand and alarm are the design's names for the
// reassurance notes: leaf "You don't need an account to ask for help.",
// peach (blue since Workbench) "Requests you made on this phone will be
// saved to your account.", sand "Requests you send are saved on this
// phone.", alarm for emergencies.
export type NoticeTone = "info" | "success" | "warning" | "error" | "leaf" | "peach" | "sand" | "alarm";

type Look = { bg: string; text: string; iconColor: string; icon: LucideIcon };

const sand: Look = { bg: colors.sand, text: colors.ink, iconColor: colors.inkSoft, icon: Info };
const leaf: Look = { bg: colors.successTint, text: colors.successInk, iconColor: colors.success, icon: CircleCheck };
const alarm: Look = { bg: colors.dangerTint, text: colors.dangerInk, iconColor: colors.danger, icon: CircleAlert };

const tones: Record<NoticeTone, Look> = {
  info: sand,
  success: leaf,
  warning: { bg: colors.waitTint, text: colors.ink, iconColor: colors.wait, icon: TriangleAlert },
  error: alarm,
  leaf,
  peach: { bg: colors.infoTint, text: colors.ink, iconColor: colors.info, icon: Smartphone },
  sand: { ...sand, icon: Smartphone },
  alarm,
};

// A message in a tinted box with an icon, like the website's
// <FormMessage>. Errors are announced as soon as they appear.
export function Notice({
  tone = "info",
  title,
  children,
  icon,
  action,
  testID,
  style,
}: {
  tone?: NoticeTone;
  title?: string;
  children?: ReactNode;
  icon?: LucideIcon;
  action?: ReactNode; // such as a small Button
  testID?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const t = tones[tone];
  const Icon = icon ?? t.icon;
  const urgent = tone === "error" || tone === "alarm";
  return (
    <View
      testID={testID}
      accessibilityRole={urgent ? "alert" : "summary"}
      accessibilityLiveRegion={urgent ? "assertive" : "polite"}
      style={[{ flexDirection: "row", alignItems: "flex-start", gap: 12, borderRadius: radii.input, backgroundColor: t.bg, padding: 16 }, style]}
    >
      <View style={{ paddingTop: 2 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Icon size={22} color={t.iconColor} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
        {title ? (
          <Text size="lg" weight="bold" style={{ color: t.text }}>
            {title}
          </Text>
        ) : null}
        {typeof children === "string" ? <Text style={{ color: t.text }}>{children}</Text> : children}
        {action ? <View style={{ marginTop: 8 }}>{action}</View> : null}
      </View>
    </View>
  );
}
