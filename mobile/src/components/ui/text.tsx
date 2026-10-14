import { Text as RNText, type TextProps as RNTextProps } from "react-native";
import { colors, tight, type, weights, type ColorName, type TextSize, type TextWeight } from "@/lib/theme";

export type TextProps = RNTextProps & {
  size?: TextSize;
  weight?: TextWeight;
  color?: ColorName;
  align?: "left" | "center" | "right";
  // tracking-tight, for headings
  tracking?: "tight";
};

// Text in the website's type scale: <Text size="sm" color="inkSoft">.
// Scales with the phone's font size setting.
export function Text({ size = "base", weight = "normal", color = "ink", align, tracking, style, ...props }: TextProps) {
  return (
    <RNText
      {...props}
      style={[
        type[size],
        {
          fontWeight: weights[weight],
          color: colors[color],
          textAlign: align,
          letterSpacing: tracking === "tight" ? tight(size) : undefined,
        },
        style,
      ]}
    />
  );
}
