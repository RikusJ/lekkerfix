import { Pressable } from "react-native";
import { ArrowLeft, House } from "lucide-react-native";
import { colors, radii, touchTarget } from "@/lib/theme";
import { focusOutline, useFocusRing } from "./focus";
import { Text } from "./text";

const PRESSED = "rgba(255, 255, 255, 0.14)";

// The header's back button, with the word: "← Back" (48dp), white on the
// slate header. The stack in app/_layout.tsx shows it on every screen that
// can go back.
export function HeaderBack({ onPress, testID = "header-back" }: { onPress: () => void; testID?: string }) {
  const { focused, focusProps } = useFocusRing();
  return (
    <Pressable
      onPress={onPress}
      {...focusProps}
      accessibilityRole="button"
      accessibilityLabel="Back"
      android_ripple={{ color: PRESSED }}
      hitSlop={4}
      testID={testID}
      style={({ pressed }) => [
        {
          minHeight: touchTarget,
          flexDirection: "row",
          alignItems: "center",
          gap: 6,
          paddingLeft: 8,
          paddingRight: 14,
          marginLeft: -8,
          marginRight: 8,
          borderRadius: radii.input,
          backgroundColor: pressed ? PRESSED : undefined,
        },
        focusOutline(focused, true),
      ]}
    >
      <ArrowLeft size={24} color={colors.onDark} strokeWidth={2.25} />
      <Text size="lg" weight="medium" color="onDark" maxFontSizeMultiplier={1.3}>
        Back
      </Text>
    </Pressable>
  );
}

// The header's way back to the start: a house with "Home" (48dp). Customer
// screens deeper in the stack show it on the right, like Fresha's logo.
export function HeaderHome({ onPress, testID = "header-home" }: { onPress: () => void; testID?: string }) {
  const { focused, focusProps } = useFocusRing();
  return (
    <Pressable
      onPress={onPress}
      {...focusProps}
      accessibilityRole="button"
      accessibilityLabel="Home"
      android_ripple={{ color: PRESSED }}
      hitSlop={4}
      testID={testID}
      style={({ pressed }) => [
        {
          minHeight: touchTarget,
          flexDirection: "row",
          alignItems: "center",
          gap: 6,
          paddingLeft: 12,
          paddingRight: 8,
          marginRight: -8,
          borderRadius: radii.input,
          backgroundColor: pressed ? PRESSED : undefined,
        },
        focusOutline(focused, true),
      ]}
    >
      <House size={22} color={colors.onDark} strokeWidth={2.25} />
      <Text size="lg" weight="medium" color="onDark" maxFontSizeMultiplier={1.3}>
        Home
      </Text>
    </Pressable>
  );
}
