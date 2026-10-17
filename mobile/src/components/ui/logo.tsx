import { View } from "react-native";
import { Wrench } from "lucide-react-native";
import { site } from "@shared/config";
import { colors, radii } from "@/lib/theme";
import { Text } from "./text";

// The website's logo (src/components/logo.tsx): a wrench on an orange
// square, then the name ("LekkerFix", from site.name).
export function Logo({ light = false }: { light?: boolean }) {
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={site.name} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <View style={{ width: 32, height: 32, borderRadius: radii.lg, backgroundColor: colors.brand500, alignItems: "center", justifyContent: "center" }}>
        <Wrench size={16} color={colors.white} strokeWidth={2.5} />
      </View>
      <Text size="xl" weight="semibold" tracking="tight" allowFontScaling={false} style={{ color: light ? colors.white : colors.ink }}>
        {site.name}
      </Text>
    </View>
  );
}
