import { View } from "react-native";
import { Star } from "lucide-react-native";
import type { Rating } from "@shared/types";
import { colors } from "@/lib/theme";
import { Text } from "./text";

// Stars as a picture, with the number in words for screen readers.
export function Stars({ value, size = 20 }: { value: number; size?: number }) {
  const full = Math.round(value);
  return (
    <View accessible accessibilityLabel={`${value} out of 5 stars`} style={{ flexDirection: "row", gap: 2 }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          size={size}
          strokeWidth={2}
          color={n <= full ? colors.starEdge : colors.lineStrong}
          fill={n <= full ? colors.star : "none"}
        />
      ))}
    </View>
  );
}

// "★ 4.9 (38 reviews)", or "New on LekkerFix" before the first review.
export function RatingLine({ rating }: { rating: Rating | null }) {
  if (!rating) return <Text color="inkSoft">New on LekkerFix</Text>;
  const reviews = `${rating.count} ${rating.count === 1 ? "review" : "reviews"}`;
  return (
    <View
      accessible
      accessibilityLabel={`Rated ${rating.average.toFixed(1)} out of 5, from ${reviews}`}
      style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
    >
      <Star size={20} strokeWidth={2} color={colors.starEdge} fill={colors.star} />
      <Text weight="bold">{rating.average.toFixed(1)}</Text>
      <Text color="inkSoft">({reviews})</Text>
    </View>
  );
}
