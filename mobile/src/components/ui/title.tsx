import type { ReactNode } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import { Text } from "./text";

// A screen's main heading (h1): Roboto bold, 30/36 by default, with an
// optional short line above it (in the brand colour) and a line of text
// under it.
export function Title({
  children,
  eyebrow,
  subtitle,
  size = "3xl",
  style,
}: {
  children: ReactNode;
  eyebrow?: ReactNode;
  subtitle?: ReactNode;
  size?: "xl" | "2xl" | "3xl";
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[{ gap: 6 }, style]}>
      {eyebrow ? (
        <Text weight="bold" color="brand700">
          {eyebrow}
        </Text>
      ) : null}
      <Text size={size} weight="bold" tracking="tight" accessibilityRole="header">
        {children}
      </Text>
      {subtitle ? <Text color="inkSoft">{subtitle}</Text> : null}
    </View>
  );
}

// A section heading (h2), 23/30 bold by default: "Popular services",
// "How it works". `action` sits at the end of the line, such as a small
// ghost Button ("See all").
export function Heading({
  children,
  size = "2xl",
  action,
  style,
}: {
  children: ReactNode;
  size?: "base" | "lg" | "xl" | "2xl";
  action?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const heading = (
    <Text size={size} weight="bold" tracking={size === "2xl" ? "tight" : undefined} accessibilityRole="header" style={action ? { flexShrink: 1 } : undefined}>
      {children}
    </Text>
  );
  if (!action) return <View style={style}>{heading}</View>;
  return (
    <View style={[{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", columnGap: 8 }, style]}>
      {heading}
      {action}
    </View>
  );
}
