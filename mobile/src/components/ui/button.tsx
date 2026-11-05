import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, View, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import { Siren, type LucideIcon } from "lucide-react-native";
import { colors, mainTarget, radii, touchTarget } from "@/lib/theme";
import { focusOutline, useFocusRing } from "./focus";
import { Text } from "./text";

// Premium Marketplace: every button is a rectangle with 10dp corners, never
// a pill.
// primary: blue with white words, the one main action on a screen
// brand: the same as primary (the name from before the redesign)
// secondary: white with a line around it (Log in, See all services)
// danger: red, for deleting, and the main button of the emergency form
// emergency: white with a red line and a siren, beside the main action
// ghost: underlined words in the brand colour, for links
// sun: yellow with navy words, the main action on a navy panel only
// light, outlineLight: on navy panels and the navy header
export type ButtonVariant =
  | "primary"
  | "brand"
  | "dark"
  | "secondary"
  | "danger"
  | "emergency"
  | "ghost"
  | "sun"
  | "light"
  | "outlineLight";

type Look = { bg: string; pressed: string; text: string; border?: string; pressedBorder?: string; ripple: string; onDark?: boolean; underline?: boolean };

const RIPPLE_LIGHT = "rgba(255, 255, 255, 0.25)";
const RIPPLE_DARK = "rgba(11, 31, 68, 0.06)";

const primary: Look = { bg: colors.brand600, pressed: colors.brand800, text: colors.white, ripple: RIPPLE_LIGHT };
const looks: Record<ButtonVariant, Look> = {
  primary,
  brand: primary,
  // Navy: neutral main actions that shouldn't compete with the blue one.
  dark: { bg: colors.navy, pressed: colors.black, text: colors.white, ripple: RIPPLE_LIGHT },
  secondary: { bg: colors.white, pressed: colors.brand50, text: colors.heading, border: colors.lineStrong, pressedBorder: colors.heading, ripple: RIPPLE_DARK },
  danger: { bg: colors.danger, pressed: colors.dangerInk, text: colors.white, ripple: RIPPLE_LIGHT },
  emergency: { bg: colors.white, pressed: colors.dangerTint, text: colors.danger, border: colors.danger, ripple: RIPPLE_DARK },
  ghost: { bg: colors.transparent, pressed: colors.brand50, text: colors.brand700, ripple: RIPPLE_DARK, underline: true },
  sun: { bg: colors.sun, pressed: "#fde047", text: colors.navy, ripple: RIPPLE_DARK, onDark: true },
  light: { bg: colors.onDark, pressed: colors.brand100, text: colors.brand700, ripple: RIPPLE_DARK, onDark: true },
  outlineLight: { bg: colors.transparent, pressed: "rgba(255, 255, 255, 0.14)", text: colors.onDark, border: colors.onDarkSoft, pressedBorder: colors.onDark, ripple: RIPPLE_LIGHT, onDark: true },
};

// lg: the screen's main action (56dp); md: everything else (48dp); sm: smaller
// words and padding for buttons inside cards and rows, still 48dp tall.
const sizes: Record<"lg" | "md" | "sm", { minHeight: number; padX: number; text: TextStyle; icon: number }> = {
  lg: { minHeight: mainTarget, padX: 24, text: { fontSize: 18, lineHeight: 24 }, icon: 22 },
  md: { minHeight: touchTarget, padX: 20, text: { fontSize: 17, lineHeight: 22 }, icon: 20 },
  sm: { minHeight: touchTarget, padX: 16, text: { fontSize: 16, lineHeight: 22 }, icon: 18 },
};

export function Button({
  children,
  onPress,
  variant = "primary",
  size = "md",
  icon,
  iconPosition = "start",
  loading = false,
  loadingText,
  disabled = false,
  fullWidth = false,
  accessibilityLabel,
  accessibilityHint,
  testID,
  style,
}: {
  children: ReactNode; // the label: always words, never only an icon
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: "lg" | "md" | "sm";
  // emergency shows a siren unless another icon is given.
  icon?: LucideIcon;
  // An arrow ("Continue") goes at the end.
  iconPosition?: "start" | "end";
  // Shows a spinner and ignores presses, like the website's pending buttons.
  loading?: boolean;
  loadingText?: string; // such as "Sending…"
  // Not for a form's submit button: keep it enabled and say what's missing
  // under the field instead.
  disabled?: boolean;
  fullWidth?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const look = looks[variant];
  const dims = sizes[size];
  const inactive = disabled || loading;
  const ghost = variant === "ghost";
  const Icon = icon ?? (variant === "emergency" ? Siren : undefined);
  const { focused, focusProps } = useFocusRing();

  const iconNode = loading ? (
    <ActivityIndicator size="small" color={look.text} />
  ) : Icon ? (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Icon size={dims.icon} color={look.text} strokeWidth={2.25} />
    </View>
  ) : null;

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      {...focusProps}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      android_ripple={{ color: look.ripple }}
      testID={testID}
      style={({ pressed }) => [
        {
          minHeight: dims.minHeight,
          paddingHorizontal: ghost ? 12 : dims.padX,
          paddingVertical: 8,
          borderRadius: radii.input,
          backgroundColor: pressed && !inactive ? look.pressed : look.bg,
          borderWidth: look.border ? 1.5 : 0,
          borderColor: pressed && !inactive && look.pressedBorder ? look.pressedBorder : look.border,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          opacity: disabled && !loading ? 0.5 : 1,
          alignSelf: fullWidth ? "stretch" : "flex-start",
        },
        focusOutline(focused, look.onDark),
        style,
      ]}
    >
      {iconPosition === "start" || loading ? iconNode : null}
      <Text
        weight="bold"
        // A link that wraps reads like a sentence, so it stays left-aligned.
        align={ghost && !fullWidth ? "left" : "center"}
        style={[dims.text, { color: look.text, flexShrink: 1 }, look.underline ? { textDecorationLine: "underline", textDecorationColor: look.text } : null]}
      >
        {loading && loadingText ? loadingText : children}
      </Text>
      {iconPosition === "end" && !loading ? iconNode : null}
    </Pressable>
  );
}
