import { Text as RNText, type TextProps as RNTextProps } from "react-native";
import { colors, fontFor, tight, type, type ColorName, type TextSize, type TextWeight } from "@/lib/theme";

export type TextProps = RNTextProps & {
  size?: TextSize;
  weight?: TextWeight;
  color?: ColorName;
  align?: "left" | "center" | "right";
  // Slightly tight tracking, for headings.
  tracking?: "tight";
  // Figures of equal width, for prices and times (R 1 450).
  tabular?: boolean;
};

// Text in the app's type scale, in Archivo (bold titles 2xl and up in its
// semi-expanded width): <Text size="sm" color="inkSoft">. Body text is the
// default (17/26). Scales with the phone's font size setting.
export function Text({ size = "base", weight = "normal", color = "ink", align, tracking, tabular, style, ...props }: TextProps) {
  return (
    <RNText
      {...props}
      style={[
        type[size],
        {
          fontFamily: fontFor(weight, size),
          color: colors[color],
          textAlign: align,
          letterSpacing: tracking === "tight" ? tight(size) : undefined,
          fontVariant: tabular ? ["tabular-nums"] : undefined,
        },
        style,
      ]}
    />
  );
}
