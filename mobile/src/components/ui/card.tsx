import type { ReactNode } from "react";
import { Pressable, View, type AccessibilityRole, type StyleProp, type ViewStyle } from "react-native";
import { ChevronRight } from "lucide-react-native";
import { colors, radii, shadows } from "@/lib/theme";
import { focusOutline, useFocusRing } from "./focus";

export type CardTone = "white" | "canvas" | "sand" | "peach" | "leaf" | "info";

const backgrounds: Record<CardTone, string> = {
  white: colors.white,
  canvas: colors.canvas,
  sand: colors.sand,
  peach: colors.brand100,
  leaf: colors.successTint,
  info: colors.infoTint, // "Accepted": blue, like its badge
};

// A box for a group of things: white with a hairline edge and a soft
// shadow (radius 20, padding 16). Tinted tones (sand, peach, leaf) have no
// edge. `panel` is the bigger box for a screen's main block (radius 28,
// padding 20, a deeper shadow), such as the Ask card or the accept form.
//
// With onPress the whole card is one button and looks it: a 2dp
// lineStrong edge and a chevron (unless `chevron` is false, when the card
// must show its own cue, like "See their profile ›"). A card without onPress
// never gets a chevron.
export function Card({
  children,
  onPress,
  chevron = true,
  tone = "white",
  padded = true,
  panel = false,
  accessibilityLabel,
  accessibilityHint,
  accessibilityRole,
  testID,
  style,
}: {
  children: ReactNode;
  onPress?: () => void;
  chevron?: boolean;
  tone?: CardTone;
  padded?: boolean;
  panel?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  accessibilityRole?: AccessibilityRole;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { focused, focusProps } = useFocusRing();
  const tinted = tone === "sand" || tone === "peach" || tone === "leaf" || tone === "info";
  const box: ViewStyle = {
    borderRadius: panel ? radii.panel : radii.card,
    backgroundColor: backgrounds[tone],
    padding: padded ? (panel ? 20 : 16) : 0,
    overflow: "hidden",
  };
  if (!onPress) {
    const lift = panel ? shadows.panel : shadows.card;
    const edge: ViewStyle = tinted ? {} : { borderWidth: 1, borderColor: colors.line, ...(tone === "white" ? lift : null) };
    return (
      <View style={[box, edge, style]} testID={testID} accessibilityLabel={accessibilityLabel} accessibilityRole={accessibilityRole}>
        {children}
      </View>
    );
  }
  return (
    <Pressable
      onPress={onPress}
      {...focusProps}
      testID={testID}
      accessibilityRole={accessibilityRole ?? "button"}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      android_ripple={{ color: colors.pressed }}
      style={({ pressed }) => [
        box,
        {
          borderWidth: 2,
          borderColor: pressed ? colors.ink : colors.lineStrong,
          backgroundColor: pressed ? colors.brand50 : box.backgroundColor,
        },
        focusOutline(focused),
        style,
      ]}
    >
      {chevron ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ flex: 1, minWidth: 0 }}>{children}</View>
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <ChevronRight size={24} color={colors.ink} strokeWidth={2.5} />
          </View>
        </View>
      ) : (
        children
      )}
    </Pressable>
  );
}
