import type { ReactNode } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import { Text } from "./text";

// A screen's main heading, like the website's
// <h1 className="text-2xl font-semibold tracking-tight">, with an optional
// small line above it and a line of text under it.
export function Title({
  children,
  eyebrow,
  subtitle,
  size = "2xl",
  style,
}: {
  children: ReactNode;
  eyebrow?: ReactNode;
  subtitle?: ReactNode;
  size?: "xl" | "2xl" | "3xl";
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[{ gap: 8 }, style]}>
      {eyebrow ? (
        <Text size="sm" weight="semibold" color="brand600">
          {eyebrow}
        </Text>
      ) : null}
      <Text size={size} weight="semibold" tracking="tight" accessibilityRole="header">
        {children}
      </Text>
      {subtitle ? <Text color="inkSoft">{subtitle}</Text> : null}
    </View>
  );
}

// A section heading (h2), like <h2 className="text-lg font-semibold">.
export function Heading({ children, size = "lg", style }: { children: ReactNode; size?: "base" | "lg" | "xl"; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={style}>
      <Text size={size} weight="semibold" accessibilityRole="header">
        {children}
      </Text>
    </View>
  );
}
