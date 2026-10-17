// Small pieces the customer screens share.
import { useCallback, useState, type ReactNode } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import { site } from "@shared/config";
import { Button, ErrorView, LoadingView, Notice, Text } from "@/components/ui";
import { OFFLINE_MESSAGE, TIMEOUT_MESSAGE } from "@/lib/api";
import { useCatalogState } from "@/lib/catalog";
import { colors, radii } from "@/lib/theme";

// A section's heading with a line under it, like the website's
// <SectionHeading>.
export function SectionHeading({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <View style={{ gap: 4 }}>
      <Text size="xl" weight="semibold" tracking="tight" accessibilityRole="header">
        {title}
      </Text>
      {subtitle ? <Text color="inkSoft">{subtitle}</Text> : null}
      {action ? <View style={{ marginTop: 4 }}>{action}</View> : null}
    </View>
  );
}

// An icon and a line of small grey text, such as "Based in Rondebosch".
export function IconLine({ icon: Icon, children, color = "inkSoft" }: { icon: LucideIcon; children: ReactNode; color?: "inkSoft" | "ink" }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 6 }}>
      <View style={{ paddingTop: 2 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Icon size={16} color={colors[color]} />
      </View>
      <Text size="sm" color={color} style={{ flex: 1, minWidth: 0 }}>
        {children}
      </Text>
    </View>
  );
}

// The website's grey info box with a brand-coloured icon.
export function InfoBox({ icon: Icon, children, style }: { icon: LucideIcon; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ flexDirection: "row", gap: 12, borderRadius: radii["2xl"], backgroundColor: colors.canvas, padding: 16 }, style]}>
      <View style={{ paddingTop: 2 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Icon size={16} color={colors.brand600} />
      </View>
      <Text size="sm" color="inkSoft" style={{ flex: 1, minWidth: 0 }}>
        {children}
      </Text>
    </View>
  );
}

// A link-like button in the brand colour ("See all pros").
export function TextLink({ children, onPress, icon, testID }: { children: string; onPress: () => void; icon?: LucideIcon; testID?: string }) {
  return (
    <Button variant="ghost" size="sm" icon={icon} onPress={onPress} testID={testID} style={{ paddingHorizontal: 8, marginHorizontal: -8 }}>
      {children}
    </Button>
  );
}

// What to show instead of a screen that needs the catalog while it isn't
// there: a spinner on the first load, or why it failed with "Try again".
// Null once the catalog (or a saved copy) is in.
export function useCatalogGate() {
  const { loading, error, updatedAt, refresh } = useCatalogState();
  if (updatedAt !== null) return null;
  if (loading) return <LoadingView />;
  if (error) {
    const offline = error === OFFLINE_MESSAGE || error === TIMEOUT_MESSAGE;
    return <ErrorView title={offline ? "You're offline" : undefined} message={error} onRetry={refresh} />;
  }
  return null;
}

// Shown while LekkerFix's database isn't connected (the catalog says
// configured: false).
export function NotSetUpNotice() {
  return (
    <Notice tone="warning" title="LekkerFix isn't ready yet">
      {`We're still setting up ${site.name} in ${site.city}. Try again a little later.`}
    </Notice>
  );
}

// Props for <Screen> pull-to-refresh: the spinner shows only for a pull,
// not for refreshes that run by themselves.
export function usePullToRefresh(refresh: () => Promise<unknown>) {
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(() => {
    setRefreshing(true);
    refresh()
      .catch(() => {})
      .finally(() => setRefreshing(false));
  }, [refresh]);
  return { refreshing, onRefresh };
}
