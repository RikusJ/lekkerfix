import type { ReactNode } from "react";
import { Pressable, View, type AccessibilityRole, type StyleProp, type ViewStyle } from "react-native";
import { ChevronRight } from "lucide-react-native";
import { colors, radii } from "@/lib/theme";

// A white box with a line around it (rounded-2xl border border-line p-4).
// With onPress the whole card is one button, with a chevron unless
// `chevron` is false.
export function Card({
  children,
  onPress,
  chevron = true,
  tone = "white",
  padded = true,
  accessibilityLabel,
  accessibilityHint,
  accessibilityRole,
  testID,
  style,
}: {
  children: ReactNode;
  onPress?: () => void;
  chevron?: boolean;
  tone?: "white" | "canvas";
  padded?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  accessibilityRole?: AccessibilityRole;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const box: ViewStyle = {
    borderRadius: radii["2xl"],
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: tone === "canvas" ? colors.canvas : colors.white,
    padding: padded ? 16 : 0,
    overflow: "hidden",
  };
  if (!onPress) {
    return (
      <View style={[box, style]} testID={testID} accessibilityLabel={accessibilityLabel} accessibilityRole={accessibilityRole}>
        {children}
      </View>
    );
  }
  return (
    <Pressable
      onPress={onPress}
      testID={testID}
      accessibilityRole={accessibilityRole ?? "button"}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      style={({ pressed }) => [box, { borderColor: pressed ? "rgba(18, 24, 38, 0.2)" : colors.line, backgroundColor: pressed ? colors.canvas : box.backgroundColor }, style]}
    >
      {chevron ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ flex: 1, minWidth: 0 }}>{children}</View>
          <ChevronRight size={20} color={colors.inkSoft} />
        </View>
      ) : (
        children
      )}
    </Pressable>
  );
}
