import { View } from "react-native";
import { Wrench } from "lucide-react-native";
import { site } from "@shared/config";
import { colors, fonts, radii } from "@/lib/theme";
import { Text } from "./text";

// The website's logo (src/components/logo.tsx): a brass wrench on a slate
// square, like the app icon, then the name ("LekkerFix", from site.name). On
// the slate header (light) the square turns brass and the wrench slate.
export function Logo({ light = false }: { light?: boolean }) {
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={site.name} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      <View style={{ width: 36, height: 36, borderRadius: radii.input, backgroundColor: light ? colors.apricot : colors.cocoa, alignItems: "center", justifyContent: "center" }}>
        <Wrench size={20} color={light ? colors.cocoa : colors.apricot} strokeWidth={2.5} />
      </View>
      <Text weight="bold" allowFontScaling={false} style={{ fontFamily: fonts.title, fontSize: 21, lineHeight: 26, letterSpacing: -0.2, color: light ? colors.onDark : colors.ink }}>
        {site.name}
      </Text>
    </View>
  );
}
