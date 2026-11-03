// The requests in tabs (New, Accepted, Appointments, Closed), like the website's
// src/app/business/requests/lead-tabs.tsx: equal segments, each with its
// count and its name, that fit a 360dp phone without scrolling sideways.
// With large text they wrap onto more rows.
import { type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { Text, focusOutline, useFocusRing, useLargeText } from "@/components/ui";
import { colors, radii } from "@/lib/theme";

export type LeadTab = { id: string; label: string; count: number; content: ReactNode };

export function LeadTabs({ tabs, active, onChange }: { tabs: LeadTab[]; active: string; onChange: (id: string) => void }) {
  const large = useLargeText();
  const current = tabs.find((t) => t.id === active) ?? tabs[0];
  return (
    <View style={{ gap: 16 }}>
      <View accessibilityRole="tablist" style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {tabs.map((tab) => (
          <Segment key={tab.id} tab={tab} selected={tab.id === current.id} large={large} onPress={() => onChange(tab.id)} />
        ))}
      </View>
      <View>{current.content}</View>
    </View>
  );
}

// One tab: the count big, the name under it. The picked one has the kit's
// selected look (peach, a 2dp ember edge) and a bar under its name, so it
// doesn't rely on colour.
function Segment({ tab, selected, large, onPress }: { tab: LeadTab; selected: boolean; large: boolean; onPress: () => void }) {
  const { focused, focusProps } = useFocusRing();
  return (
    <Pressable
      onPress={onPress}
      {...focusProps}
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      accessibilityLabel={`${tab.label}, ${tab.count}`}
      android_ripple={{ color: colors.pressed }}
      testID={`tab-${tab.id}`}
      style={({ pressed }) => [
        {
          flexGrow: 1,
          flexBasis: large ? "40%" : 0,
          minWidth: 0,
          minHeight: 72,
          alignItems: "center",
          justifyContent: "center",
          paddingTop: 8,
          paddingBottom: 6,
          paddingHorizontal: 4,
          borderRadius: radii.input,
          borderWidth: selected ? 2 : 1.5,
          borderColor: selected ? colors.brand600 : pressed ? colors.ink : colors.lineStrong,
          backgroundColor: selected ? colors.brand100 : pressed ? colors.brand50 : colors.white,
        },
        focusOutline(focused),
      ]}
    >
      <Text size="xl" weight="bold" tabular>
        {tab.count}
      </Text>
      <Text size="sm" weight={selected ? "bold" : "medium"} align="center" color={selected ? "ink" : "inkSoft"}>
        {tab.label}
      </Text>
      <View style={{ marginTop: 4, width: 28, height: 4, borderRadius: radii.full, backgroundColor: selected ? colors.brand700 : colors.transparent }} />
    </Pressable>
  );
}
