import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, View, type StyleProp, type ViewStyle } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import { colors, radii, touchTarget } from "@/lib/theme";
import { Text } from "./text";

// primary: dark, the main action (the website's bg-ink buttons)
// brand: orange, for the one call to action on a page
// secondary: white with a line around it
// danger: red, for cancelling and deleting
// ghost: just the words, in the brand colour
export type ButtonVariant = "primary" | "brand" | "secondary" | "danger" | "ghost";

const looks: Record<ButtonVariant, { bg: string; pressed: string; text: string; border?: string; spinner: string }> = {
  primary: { bg: colors.ink, pressed: "#2c3240", text: colors.white, spinner: colors.white },
  brand: { bg: colors.brand500, pressed: colors.brand600, text: colors.white, spinner: colors.white },
  secondary: { bg: colors.white, pressed: colors.canvas, text: colors.ink, border: colors.line, spinner: colors.ink },
  danger: { bg: colors.red600, pressed: colors.red700, text: colors.white, spinner: colors.white },
  ghost: { bg: colors.transparent, pressed: colors.brand50, text: colors.brand700, spinner: colors.brand700 },
};

export function Button({
  children,
  onPress,
  variant = "primary",
  size = "md",
  icon: Icon,
  loading = false,
  loadingText,
  disabled = false,
  fullWidth = false,
  accessibilityLabel,
  accessibilityHint,
  testID,
  style,
}: {
  children: ReactNode; // the label
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: "md" | "sm";
  icon?: LucideIcon;
  // Shows a spinner and ignores presses, like the website's pending buttons.
  loading?: boolean;
  loadingText?: string; // such as "Sending…"
  disabled?: boolean;
  fullWidth?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const look = looks[variant];
  const inactive = disabled || loading;
  const small = size === "sm";
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      testID={testID}
      style={({ pressed }) => [
        {
          minHeight: small ? touchTarget : 48,
          paddingHorizontal: small ? 16 : 24,
          paddingVertical: small ? 8 : 12,
          borderRadius: radii.full,
          backgroundColor: pressed && !inactive ? look.pressed : look.bg,
          borderWidth: look.border ? 1 : 0,
          borderColor: look.border,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          opacity: disabled && !loading ? 0.5 : loading ? 0.7 : 1,
          alignSelf: fullWidth ? "stretch" : "flex-start",
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={look.spinner} />
      ) : Icon ? (
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Icon size={small ? 16 : 18} color={look.text} strokeWidth={2.25} />
        </View>
      ) : null}
      <Text size={small ? "sm" : "base"} weight="semibold" align="center" style={{ color: look.text, flexShrink: 1 }}>
        {loading && loadingText ? loadingText : children}
      </Text>
    </Pressable>
  );
}
