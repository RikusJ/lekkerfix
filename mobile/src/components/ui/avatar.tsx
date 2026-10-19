import { View } from "react-native";
import { avatarColor, colors, radii } from "@/lib/theme";
import { Text } from "./text";

// A business's initials on its colour (business.color is a Tailwind class
// such as "bg-sky-600"; see avatarColors). Decorative: the name is always
// shown next to it. A fixed size, so the initials don't scale.
export function Avatar({ name, color, size = 56 }: { name: string; color: string; size?: number }) {
  const initials = name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: size,
        height: size,
        borderRadius: radii.full,
        backgroundColor: avatarColor(color),
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}
    >
      <Text
        weight="bold"
        allowFontScaling={false}
        style={{ color: colors.white, fontSize: Math.round(size * 0.32), lineHeight: Math.round(size * 0.45) }}
      >
        {initials}
      </Text>
    </View>
  );
}
