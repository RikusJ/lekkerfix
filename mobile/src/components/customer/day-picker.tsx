import { useEffect, useMemo, useRef } from "react";
import { Pressable, ScrollView, type ScrollViewInstance } from "react-native";
import { isoDay } from "@shared/jobs";
import { Text } from "@/components/ui";
import { colors, radii, touchTarget } from "@/lib/theme";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAY_WIDTH = 76;
const GAP = 8;

// The next `count` days from today as a row to swipe, for picking a visit's
// date. value is "YYYY-MM-DD".
export function DayPicker({ value, onChange, count = 21 }: { value: string; onChange: (day: string) => void; count?: number }) {
  const scroller = useRef<ScrollViewInstance>(null);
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
              minWidth: DAY_WIDTH,
              minHeight: touchTarget,
              paddingVertical: 10,
              paddingHorizontal: 10,
              alignItems: "center",
              borderRadius: radii.input,
              borderWidth: selected ? 2 : 1.5,
              margin: selected ? 0 : 0.5,
              borderColor: selected ? colors.brand600 : pressed ? colors.ink : colors.lineStrong,
              backgroundColor: selected ? colors.brand100 : pressed ? colors.brand50 : colors.white,
            })}
          >
            <Text size="xs" weight={selected ? "bold" : "medium"} color={selected ? "ink" : "inkSoft"}>
              {top}
            </Text>
            <Text size="xl" weight="bold" tabular>
              {date.getDate()}
            </Text>
            <Text size="xs" color={selected ? "ink" : "inkSoft"}>
              {MONTHS[date.getMonth()]}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
