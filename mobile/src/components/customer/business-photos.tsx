// A business's photos, from /photos/<id> on the website: a strip at the top
// of its card, like src/components/business-photos.tsx.
import { useState, type ReactNode } from "react";
import { Image, ScrollView, View } from "react-native";
import type { Business } from "@shared/types";
import { photoUri } from "@/lib/api";
import { colors, radii } from "@/lib/theme";
import { Avatar } from "@/components/ui";

type Pictured = Pick<Business, "name" | "cover" | "photos">;

const MAX_SLIDES = 5;

export function businessPictures(business: Pictured) {
  return [business.cover, ...business.photos].filter((p): p is string => Boolean(p));
}

// The cover (or first work photo) large, and two more beside it. Nothing
// when the business has no photos yet.
export function PhotoStrip({ business, height = 150 }: { business: Pictured; height?: number }) {
  const pictures = businessPictures(business).slice(0, 3);
  if (!pictures.length) return null;
  const picture = (src: string) => (
    <Image
      key={src}
      source={{ uri: photoUri(src) }}
      style={{ flex: 1, width: "100%", backgroundColor: colors.sand }}
      resizeMode="cover"
    />
  );
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Photos from ${business.name}`}
      style={{ height, flexDirection: "row", gap: 3, backgroundColor: colors.sand }}
    >
      <View style={{ flex: 2 }}>{picture(pictures[0])}</View>
      {pictures.length > 1 ? <View style={{ flex: 1, gap: 3 }}>{pictures.slice(1).map(picture)}</View> : null}
    </View>
  );
}

// Like Fresha's cards: the photos side by side to swipe through, with dots
// for which one shows. Without photos, the business's logo or initials on
// grey, so every card has the same shape.
export function PhotoCarousel({ business, height = 200, rounded = true, children, testID }: {
  business: Pictured & Pick<Business, "color" | "logo">;
  height?: number;
  rounded?: boolean;
  // Drawn over the photos, like a badge.
  children?: ReactNode;
  testID?: string;
}) {
  const pictures = businessPictures(business).slice(0, MAX_SLIDES);
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);
  const corner = rounded ? 18 : 0;

  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ height, borderRadius: corner, overflow: "hidden", backgroundColor: colors.sand }}
      testID={testID}
    >
      {pictures.length === 0 ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <Avatar name={business.name} color={business.color} logo={business.logo} size={72} />
        </View>
      ) : (
        <ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          accessible
          accessibilityRole="image"
          accessibilityLabel={`${pictures.length === 1 ? "Photo" : `${pictures.length} photos`} from ${business.name}`}
          scrollEventThrottle={32}
          onScroll={(e) => width && setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        >
          {pictures.map((src) => (
            <Image key={src} source={{ uri: photoUri(src) }} style={{ width: width || 1, height }} resizeMode="cover" />
          ))}
        </ScrollView>
      )}
      {pictures.length > 1 ? (
        <View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ position: "absolute", bottom: 10, left: 0, right: 0, flexDirection: "row", justifyContent: "center", gap: 6 }}
        >
          {pictures.map((src, i) => (
            <View
              key={src}
              style={{ width: 7, height: 7, borderRadius: radii.full, backgroundColor: i === index ? colors.white : "rgba(255, 255, 255, 0.55)" }}
            />
          ))}
        </View>
      ) : null}
      {children}
    </View>
  );
}
