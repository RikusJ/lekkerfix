import { Pressable, View, type StyleProp, type ViewStyle } from "react-native";
import { ChevronRight, House, Wrench, type LucideIcon } from "lucide-react-native";
import { colors, radii } from "@/lib/theme";
import { focusOutline, useFocusRing } from "./focus";
import { Text } from "./text";

// The two ways to sign up always look the same, on the website and in the
// app: the Customer row on peach-soft with a white house on an ember disc,
// the Contractor or Business row on white with an apricot wrench on a
// cocoa disc.
const variants = {
  customer: { bg: colors.brand50, pressed: colors.brand100, disc: colors.brand600, iconColor: colors.white, icon: House },
  business: { bg: colors.white, pressed: colors.brand50, disc: colors.cocoa, iconColor: colors.apricot, icon: Wrench },
} as const;

// One big row that is one button: a disc with an icon, a title, one line
// under it and a chevron. Made for the sign-up choice; the screen decides
// where it goes.
//
//   <ChoiceRow variant="customer" title="Sign up as a Customer" detail="I need help at home"
//     onPress={() => router.push(customerHref.signup)} testID="choose-customer" />
//
// size="lg" is the larger version for the signed-out Account tab.
// Always stack the rows; never put two side by side.
export function ChoiceRow({
  variant,
  title,
  detail,
  onPress,
  icon,
  size = "md",
  accessibilityHint,
  testID,
  style,
}: {
  variant: "customer" | "business";
  title: string;
  detail?: string;
  onPress: () => void;
  icon?: LucideIcon; // a house or a wrench by default
  size?: "md" | "lg";
  accessibilityHint?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const v = variants[variant];
  const Icon = icon ?? v.icon;
  const large = size === "lg";
  const disc = large ? 56 : 48;
  const { focused, focusProps } = useFocusRing();
  return (
    <Pressable
      onPress={onPress}
      {...focusProps}
      accessibilityRole="button"
      accessibilityLabel={detail ? `${title}. ${detail}` : title}
      accessibilityHint={accessibilityHint}
      android_ripple={{ color: colors.pressed }}
      testID={testID}
      style={({ pressed }) => [
        {
          minHeight: large ? 96 : 72,
          flexDirection: "row",
          alignItems: "center",
          gap: 14,
          paddingVertical: 12,
          paddingLeft: 14,
          paddingRight: 12,
          borderRadius: radii.card,
          borderWidth: 2,
          borderColor: pressed ? colors.ink : colors.lineStrong,
          backgroundColor: pressed ? v.pressed : v.bg,
        },
        focusOutline(focused),
        style,
      ]}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ width: disc, height: disc, borderRadius: Math.round(disc * 0.31), backgroundColor: v.disc, alignItems: "center", justifyContent: "center" }}
      >
        <Icon size={large ? 30 : 26} color={v.iconColor} strokeWidth={2} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text size={large ? "xl" : "lg"} weight="bold">
          {title}
        </Text>
        {detail ? (
          <Text color="inkSoft" style={{ lineHeight: 24 }}>
            {detail}
          </Text>
        ) : null}
      </View>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <ChevronRight size={24} color={colors.ink} strokeWidth={2.5} />
      </View>
    </Pressable>
  );
}
