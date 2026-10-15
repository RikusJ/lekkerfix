// The requests in tabs (New, Quoted, Booked, Closed), like the website's
// src/app/business/requests/lead-tabs.tsx: pills with counts in a row that
// scrolls sideways when the text is large.
import { type ReactNode } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Text } from "@/components/ui";
import { colors, radii, touchTarget } from "@/lib/theme";

export type LeadTab = { id: string; label: string; count: number; content: ReactNode };

export function LeadTabs({ tabs, active, onChange }: { tabs: LeadTab[]; active: string; onChange: (id: string) => void }) {
  const current = tabs.find((t) => t.id === active) ?? tabs[0];
  return (
    <View style={{ gap: 16 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ paddingHorizontal: 16 }}>
        <View
          accessibilityRole="tablist"
          style={{ flexDirection: "row", gap: 4, padding: 4, borderRadius: radii.full, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white }}
        >
          {tabs.map((tab) => {
            const selected = tab.id === current.id;
            return (
              <Pressable
                key={tab.id}
                onPress={() => onChange(tab.id)}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                accessibilityLabel={`${tab.label}, ${tab.count}`}
                testID={`tab-${tab.id}`}
                style={({ pressed }) => ({
                  minHeight: touchTarget,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  paddingHorizontal: 14,
                  borderRadius: radii.full,
                  backgroundColor: selected ? colors.ink : pressed ? colors.pressed : colors.transparent,
                })}
              >
                <Text size="sm" weight="semibold" style={{ color: selected ? colors.white : colors.inkSoft }}>
                  {tab.label}
                </Text>
                <View
                  style={{
                    minWidth: 20,
                    paddingHorizontal: 6,
                    borderRadius: radii.full,
                    backgroundColor: selected ? "rgba(255, 255, 255, 0.2)" : colors.canvas,
                  }}
                >
                  <Text size="xs" align="center" style={{ color: selected ? colors.white : colors.inkSoft }}>
                    {tab.count}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
      <View>{current.content}</View>
    </View>
  );
}
