import { Image, View } from "react-native";
import { photoUri } from "@/lib/api";
import { avatarColor, colors, radii } from "@/lib/theme";
import { Text } from "./text";

// A business's logo, or its initials on its colour (business.color is a
// Tailwind class such as "bg-sky-600"; see avatarColors). Decorative: the
// name is always shown next to it. A fixed size, so the initials don't
// scale. `ring` draws a white edge, for an avatar over a photo. Square with
// small corners, like the website's.
export function Avatar({
  name,
  color,
  logo,
  size = 56,
  ring = false,
}: {
  name: string;
  color: string;
  logo?: string | null;
  size?: number;
  ring?: boolean;
}) {
  const initials = name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2);
  const uri = photoUri(logo);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: size,
        height: size,
        borderRadius: radii.card,
        backgroundColor: uri ? colors.white : avatarColor(color),
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        overflow: "hidden",
        borderWidth: ring ? 3 : 0,
        borderColor: colors.white,
      }}
    >
      {uri ? (
        <Image source={{ uri }} style={{ width: "100%", height: "100%" }} resizeMode="cover" />
      ) : (
        <Text
          weight="bold"
          allowFontScaling={false}
          style={{ color: colors.white, fontSize: Math.round(size * 0.32), lineHeight: Math.round(size * 0.45) }}
        >
          {initials}
        </Text>
      )}
    </View>
  );
}
