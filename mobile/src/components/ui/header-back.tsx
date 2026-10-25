import { Pressable } from "react-native";
import { ArrowLeft } from "lucide-react-native";
import { colors, radii, touchTarget } from "@/lib/theme";
import { focusOutline, useFocusRing } from "./focus";
import { Text } from "./text";

// The header's back button, with the word: "← Back" (48dp). The stack in
// app/_layout.tsx shows it on every screen that can go back.
export function HeaderBack({ onPress, testID = "header-back" }: { onPress: () => void; testID?: string }) {
  const { focused, focusProps } = useFocusRing();
  return (
    <Pressable
      onPress={onPress}
      {...focusProps}
      accessibilityRole="button"
      accessibilityLabel="Back"
      android_ripple={{ color: colors.pressed }}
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
          borderRadius: radii.full,
          backgroundColor: pressed ? colors.brand50 : undefined,
        },
        focusOutline(focused),
      ]}
    >
      <ArrowLeft size={24} color={colors.ink} strokeWidth={2.25} />
      <Text size="lg" weight="medium" maxFontSizeMultiplier={1.3}>
        Back
      </Text>
    </Pressable>
  );
}
