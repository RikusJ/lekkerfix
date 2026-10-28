// A business's photos, from /photos/<id> on the website: a strip at the top
// of its card, like src/components/business-photos.tsx.
import { Image, View } from "react-native";
import type { Business } from "@shared/types";
import { photoUri } from "@/lib/api";
import { colors } from "@/lib/theme";

type Pictured = Pick<Business, "name" | "cover" | "photos">;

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
