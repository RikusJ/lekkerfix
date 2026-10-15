// The four tabs. The business tab says "For pros" until a business logs in.
import type { ColorValue } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import { BriefcaseBusiness, ClipboardList, House, Search } from "lucide-react-native";
import { Tabs } from "expo-router/js-tabs";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Logo } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { colors } from "@/lib/theme";

function tabIcon(Icon: LucideIcon) {
  function TabIcon({ color, focused }: { color: ColorValue; focused: boolean }) {
    return <Icon size={24} color={String(color)} strokeWidth={focused ? 2.25 : 2} />;
  }
  return TabIcon;
}

export default function TabsLayout() {
  const { session } = useAuth();
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.white },
        headerTintColor: colors.ink,
        headerTitleStyle: { fontWeight: "600", color: colors.ink },
        tabBarActiveTintColor: colors.brand600,
        tabBarInactiveTintColor: colors.inkSoft,
        tabBarLabelStyle: { fontSize: 12, lineHeight: 16, fontWeight: "500" },
        // Taller than the default so the labels fit, and kept at their size:
        // the phone's large text setting would cut them off.
        tabBarAllowFontScaling: false,
        tabBarStyle: {
          backgroundColor: colors.white,
          borderTopColor: colors.line,
          height: 64 + insets.bottom,
          paddingTop: 4,
          paddingBottom: 4 + insets.bottom,
        },
        // Keeps the tabs from riding up on the keyboard on Android.
        tabBarHideOnKeyboard: true,
        sceneStyle: { backgroundColor: colors.white },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: "Home", headerTitle: () => <Logo />, headerTitleAlign: "left", tabBarIcon: tabIcon(House) }}
      />
      <Tabs.Screen name="find" options={{ title: "Find a pro", tabBarIcon: tabIcon(Search) }} />
      <Tabs.Screen name="requests" options={{ title: "My requests", tabBarIcon: tabIcon(ClipboardList) }} />
      <Tabs.Screen
        name="business"
        options={{ title: session ? "My business" : "For pros", tabBarIcon: tabIcon(BriefcaseBusiness) }}
      />
    </Tabs>
  );
}
