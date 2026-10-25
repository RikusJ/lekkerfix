// Small pieces the customer screens share.
import { useCallback, useState, type ReactNode } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import { Check, type LucideIcon } from "lucide-react-native";
import { site } from "@shared/config";
import { getService } from "@shared/data";
import { popularServices } from "@shared/search";
import type { Catalog, Service } from "@shared/types";
import { Card, ErrorView, LoadingView, Notice, ServiceDisc, Text, useLargeText } from "@/components/ui";
import { OFFLINE_MESSAGE, TIMEOUT_MESSAGE } from "@/lib/api";
import { useCatalogState } from "@/lib/catalog";
import { colors } from "@/lib/theme";

// An icon and a line of secondary text, such as "Based in Rondebosch".
export function IconLine({ icon: Icon, children, color = "inkSoft" }: { icon: LucideIcon; children: ReactNode; color?: "inkSoft" | "ink" }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
      <View style={{ paddingTop: 3 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Icon size={20} color={colors[color]} />
      </View>
      <Text color={color} style={{ flex: 1, minWidth: 0 }}>
        {children}
      </Text>
    </View>
  );
}

// Service tiles, two to a row (one with large text). A tile is a tappable
// card with the service's disc and its name ending in "›"; `selected` gives
// it the one selected look (peach, ember edge and a check) for picking a
// service in the request form.
export function ServiceTiles({
  services,
  onPick,
  selected,
  hint,
  testIDPrefix,
}: {
  services: Service[];
  onPick: (service: Service) => void;
  selected?: string;
  hint?: (service: Service) => string | undefined;
  testIDPrefix: string;
}) {
  const large = useLargeText();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
      {services.map((s) => {
        const on = s.slug === selected;
        return (
          <Card
            key={s.slug}
            onPress={() => onPick(s)}
            chevron={false}
            tone={on ? "peach" : "white"}
            // Card can't take accessibilityState yet, so the label says it.
            accessibilityLabel={[on ? `${s.name}, selected` : s.name, hint?.(s)].filter(Boolean).join(". ")}
            testID={`${testIDPrefix}-${s.slug}`}
            style={[
              { flexBasis: large ? "100%" : "45%", flexGrow: 1, minHeight: 68, paddingVertical: 10, paddingHorizontal: 12, justifyContent: "center" },
              on ? { borderColor: colors.brand600 } : null,
            ]}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <View>
                <ServiceDisc icon={s.icon} />
                {on ? (
                  // A tick on the disc, so the name keeps its room.
                  <View
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                    style={{
                      position: "absolute",
                      right: -6,
                      bottom: -6,
                      width: 24,
                      height: 24,
                      borderRadius: 12,
                      borderWidth: 2,
                      borderColor: colors.brand100,
                      backgroundColor: colors.brand600,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Check size={14} color={colors.white} strokeWidth={3} />
                  </View>
                ) : null}
              </View>
              <Text weight={on ? "bold" : "medium"} style={{ flex: 1, minWidth: 0 }}>
                {s.name}
                {on ? null : (
                  <Text weight="bold" color="brand700">
                    {/* A no-break space keeps the "›" with the last word. */}
                    {"\u00a0›"}
                  </Text>
                )}
              </Text>
            </View>
          </Card>
        );
      })}
    </View>
  );
}

// A row of things that sit side by side, and stack under each other when
// the phone's text is large (buttons, "label and button" rows).
export function SideBySide({ children, gap = 10, style }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) {
  const large = useLargeText();
  return <View style={[{ flexDirection: large ? "column" : "row", alignItems: large ? "stretch" : "center", gap }, style]}>{children}</View>;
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

// "Thabo", from "Thabo Mokoena".
export function firstName(name: string) {
  return name.trim().split(/\s+/)[0] ?? name;
}

// The eight services shown first (on Home and in the request form), as in
// the design the owner approved; any that are missing are made up from the
// most asked-for ones.
const topServiceSlugs = ["plumbing", "electrical", "domestic-workers", "deep-cleaning", "garden-services", "pool-services", "security", "handyman"];

export function topServices(catalog: Catalog, count = topServiceSlugs.length) {
  const chosen = topServiceSlugs.map((slug) => getService(catalog, slug)).filter((s): s is Service => s !== undefined);
  const extra = popularServices(catalog).filter((s) => !chosen.includes(s));
  return [...chosen, ...extra].slice(0, count);
}
