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

// Titles (2xl and up) are navy unless a colour is given; other text is ink.
const titleSizes: TextSize[] = ["2xl", "3xl", "4xl"];

// Text in the app's type scale, in Plus Jakarta Sans (bold titles 2xl and up
// in its extra bold): <Text size="sm" color="inkSoft">. Body text is the
// default (17/26). Scales with the phone's font size setting.
export function Text({ size = "base", weight = "normal", color, align, tracking, tabular, style, ...props }: TextProps) {
  const tone: ColorName = color ?? (titleSizes.includes(size) ? "heading" : "ink");
  return (
    <RNText
      {...props}
      style={[
        type[size],
        {
          fontFamily: fontFor(weight, size),
          color: colors[tone],
          textAlign: align,
          letterSpacing: tracking === "tight" ? tight(size) : undefined,
          fontVariant: tabular ? ["tabular-nums"] : undefined,
        },
        style,
      ]}
    />
  );
}
