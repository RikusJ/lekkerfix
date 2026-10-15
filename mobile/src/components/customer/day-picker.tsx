import { useEffect, useMemo, useRef } from "react";
import { Pressable, ScrollView } from "react-native";
import { isoDay } from "@shared/jobs";
import { Text } from "@/components/ui";
import { colors, radii } from "@/lib/theme";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAY_WIDTH = 76;
const GAP = 8;

// The next `count` days from today as a row to swipe, for picking a visit's
// date. value is "YYYY-MM-DD".
export function DayPicker({ value, onChange, count = 21 }: { value: string; onChange: (day: string) => void; count?: number }) {
  const scroller = useRef<ScrollView>(null);
  const days = useMemo(() => {
    const out: { iso: string; date: Date }[] = [];
    const start = new Date();
    for (let i = 0; i < count; i++) {
      const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      out.push({ iso: isoDay(date), date });
    }
    return out;
  }, [count]);

  // Start with the picked day in view.
  const index = days.findIndex((d) => d.iso === value);
  useEffect(() => {
    if (index > 2) scroller.current?.scrollTo({ x: (index - 1) * (DAY_WIDTH + GAP), animated: false });
    // Only when the row first shows.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <ScrollView
      ref={scroller}
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityRole="radiogroup"
      style={{ marginHorizontal: -16 }}
      contentContainerStyle={{ paddingHorizontal: 16, gap: GAP }}
    >
      {days.map(({ iso, date }, i) => {
        const selected = iso === value;
        const top = i === 0 ? "Today" : i === 1 ? "Tomorrow" : WEEKDAYS[date.getDay()];
        const spoken = `${i === 0 ? "Today, " : i === 1 ? "Tomorrow, " : ""}${WEEKDAYS[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]}`;
        const color = selected ? colors.white : colors.ink;
        return (
          <Pressable
            key={iso}
            onPress={() => onChange(iso)}
            accessibilityRole="radio"
            accessibilityLabel={spoken}
            accessibilityState={{ selected, checked: selected }}
            aria-checked={selected}
            testID={`day-${iso}`}
            style={({ pressed }) => ({
              width: DAY_WIDTH,
              paddingVertical: 10,
              alignItems: "center",
              borderRadius: radii["2xl"],
              borderWidth: 1,
              borderColor: selected ? colors.ink : pressed ? "rgba(18, 24, 38, 0.3)" : colors.line,
              backgroundColor: selected ? colors.ink : colors.white,
            })}
          >
            <Text size="xs" weight="medium" numberOfLines={1} style={{ color: selected ? colors.white : colors.inkSoft }}>
              {top}
            </Text>
            <Text size="xl" weight="semibold" style={{ color }}>
              {date.getDate()}
            </Text>
            <Text size="xs" style={{ color: selected ? colors.white : colors.inkSoft }}>
              {MONTHS[date.getMonth()]}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
