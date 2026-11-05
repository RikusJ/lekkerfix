import type { ReactNode } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import {
  BadgeCheck,
  CalendarCheck,
  CircleAlert,
  CircleCheck,
  CircleX,
  Clock,
  Handshake,
  Info,
  Siren,
  Store,
  type LucideIcon,
} from "lucide-react-native";
import { jobStage, stageLabels } from "@shared/jobs";
import type { JobStage, JobStatus } from "@shared/types";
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
  | "accepted"
  | "booked"
  | "done"
  | "cancelled"
  | "emergency"
  | "check"
  | "example";

type Look = { bg: string; text: string; icon?: LucideIcon; iconColor?: string; border?: string; dashed?: boolean };

const waiting: Look = { bg: colors.waitTint, text: colors.wait, icon: Clock };
const peach: Look = { bg: colors.brand100, text: colors.brand700 };
const success: Look = { bg: colors.successTint, text: colors.successInk, icon: CircleCheck, iconColor: colors.success };
const info: Look = { bg: colors.infoTint, text: colors.info, icon: Info };
// A check the LekkerFix team made (Licence checked, Insured): the blue seal
// on pale blue, like the website, so a check never looks like a request's
// status.
const check: Look = { bg: colors.sealTint, text: colors.sealInk, icon: BadgeCheck, iconColor: colors.seal };
// A confirmed appointment is navy with a yellow icon; a completed job green.
const booked: Look = { bg: colors.navy, text: colors.onDark, icon: CalendarCheck, iconColor: colors.sun };
const done: Look = success;
const alarm: Look = { bg: colors.dangerTint, text: colors.dangerInk, iconColor: colors.danger };

const tones: Record<BadgeTone, Look> = {
  neutral: { bg: colors.sand, text: colors.inkSoft },
  brand: peach,
  success,
  warning: waiting,
  danger: { ...alarm, icon: CircleAlert },
  info,
  dark: { bg: colors.navy, text: colors.onDark },
  waiting,
  choose: peach,
  accepted: { ...info, icon: Handshake },
  booked,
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
          borderWidth: t.border ? (t.dashed || t.border === colors.lineStrong ? 1.5 : 1) : 0,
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

// How a customer's request stands, with its icon, the same words as the
// website: "Waiting for business", "Choose a business" (an open request
// nobody has now: the one chosen turned it down or handed it back),
// "Accepted" (no exact time yet), "Appointment confirmed", "Completed",
// "Cancelled".
export function JobStatusBadge({
  status,
  hasAppointment = false,
  needsBusiness = false,
  testID,
  style,
}: {
  status: JobStatus;
  hasAppointment?: boolean;
  needsBusiness?: boolean;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { tone, label } = jobStatusBadge(status, needsBusiness, hasAppointment);
  return (
    <Badge tone={tone} icon={tone === "choose" ? Store : undefined} testID={testID} style={style}>
      {label}
    </Badge>
  );
}

const stageTones: Record<JobStage, BadgeTone> = {
  waiting: "waiting",
  accepted: "accepted",
  appointment: "booked",
  completed: "done",
  cancelled: "cancelled",
};

export function jobStatusBadge(status: JobStatus, needsBusiness = false, hasAppointment = false): { tone: BadgeTone; label: string } {
  if (status === "open" && needsBusiness) return { tone: "choose", label: "Choose a business" };
  const stage = jobStage({ status, appointment: hasAppointment || null });
  return { tone: stageTones[stage], label: stageLabels[stage] };
}
