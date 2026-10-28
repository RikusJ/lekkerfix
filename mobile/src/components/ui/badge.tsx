import type { ReactNode } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import {
  CalendarCheck,
  CircleAlert,
  CircleCheck,
  CircleX,
  Clock,
  Info,
  Siren,
  Store,
  type LucideIcon,
} from "lucide-react-native";
import { jobStatusLabels } from "@shared/jobs";
import type { JobStatus } from "@shared/types";
import { colors, radii } from "@/lib/theme";
import { Text } from "./text";

// The general tones, then the job statuses, then the business checks and
// the "Example" tag.
export type BadgeTone =
  | "neutral"
  | "brand"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "dark"
  | "waiting"
  | "choose"
  | "booked"
  | "done"
  | "cancelled"
  | "emergency"
  | "check"
  | "example";

type Look = { bg: string; text: string; icon?: LucideIcon; iconColor?: string; border?: string; dashed?: boolean };

const waiting: Look = { bg: colors.sand, text: colors.inkSoft, icon: Clock };
const peach: Look = { bg: colors.brand100, text: colors.brand700 };
const check: Look = { bg: colors.successTint, text: colors.successInk, icon: CircleCheck, iconColor: colors.success };
const done: Look = { bg: colors.white, text: colors.ink, icon: CircleCheck, border: colors.lineStrong };
const alarm: Look = { bg: colors.dangerTint, text: colors.dangerInk, iconColor: colors.danger };

const tones: Record<BadgeTone, Look> = {
  neutral: { bg: colors.sand, text: colors.inkSoft },
  brand: peach,
  success: check,
  warning: waiting,
  danger: { ...alarm, icon: CircleAlert },
  info: { ...done, icon: Info },
  dark: { bg: colors.cocoa, text: colors.onDark },
  waiting,
  choose: peach,
  booked: { ...check, icon: CalendarCheck },
  done,
  cancelled: { bg: colors.stone, text: colors.inkSoft, icon: CircleX },
  emergency: { ...alarm, icon: Siren },
  check,
  example: { bg: colors.sand, text: colors.inkSoft, border: colors.lineStrong, dashed: true },
};

// A label you can't tap: no edge, small corners, an icon and words, so it
// never relies on colour ("Booked", "Insured", "Emergency call-outs").
// Each tone brings its icon; pass `icon` for another, or `icon={null}` for
// none.
export function Badge({
  children,
  tone = "neutral",
  icon,
  testID,
  style,
}: {
  children: ReactNode;
  tone?: BadgeTone;
  icon?: LucideIcon | null;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const t = tones[tone];
  const Icon = icon === null ? undefined : (icon ?? t.icon);
  return (
    <View
      testID={testID}
      style={[
        {
          flexDirection: "row",
          alignItems: "center",
          alignSelf: "flex-start",
          maxWidth: "100%",
          gap: 6,
          paddingHorizontal: 10,
          paddingVertical: 3,
          borderRadius: radii.badge,
          backgroundColor: t.bg,
          borderWidth: t.border ? 1.5 : 0,
          borderColor: t.border,
          borderStyle: t.dashed ? "dashed" : "solid",
        },
        style,
      ]}
    >
      {Icon ? (
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Icon size={18} color={t.iconColor ?? t.text} strokeWidth={2.5} />
        </View>
      ) : null}
      <Text size="sm" weight="bold" style={{ color: t.text, flexShrink: 1 }}>
        {children}
      </Text>
    </View>
  );
}

// How a customer's request stands, with its icon: "Waiting for the
// business", "Choose a business" (an open request nobody has now: the one
// chosen turned it down), "Confirmed", "Done", "Cancelled".
export function JobStatusBadge({
  status,
  needsBusiness = false,
  testID,
  style,
}: {
  status: JobStatus;
  needsBusiness?: boolean;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { tone, label } = jobStatusBadge(status, needsBusiness);
  return (
    <Badge tone={tone} icon={tone === "choose" ? Store : undefined} testID={testID} style={style}>
      {label}
    </Badge>
  );
}

export function jobStatusBadge(status: JobStatus, needsBusiness = false): { tone: BadgeTone; label: string } {
  if (status === "open" && needsBusiness) return { tone: "choose", label: "Choose a business" };
  const tone: Record<JobStatus, BadgeTone> = { open: "waiting", booked: "booked", done: "done", cancelled: "cancelled" };
  return { tone: tone[status], label: jobStatusLabels[status] };
}
