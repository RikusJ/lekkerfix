import { View } from "react-native";
import { Wrench } from "lucide-react-native";
import { site } from "@shared/config";
import { colors } from "@/lib/theme";
import { Text } from "./text";

// The website's logo (src/components/logo.tsx): a white wrench on the
// spark-orange square, then the name ("LekkerFix", from site.name).
export function Logo({ light = false }: { light?: boolean }) {
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={site.name} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      <View style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: colors.brand500, alignItems: "center", justifyContent: "center" }}>
        <Wrench size={20} color={colors.white} strokeWidth={2.5} />
      </View>
      <Text weight="bold" allowFontScaling={false} style={{ fontSize: 21, lineHeight: 26, letterSpacing: -0.2, color: light ? colors.onDark : colors.ink }}>
        {site.name}
      </Text>
    </View>
  );
}
