import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { Siren, Star } from "lucide-react-native";
import { getService, offers } from "@shared/data";
import { formatDate } from "@shared/jobs";
import type { Business } from "@shared/types";
import { Text, focusOutline, useFocusRing } from "@/components/ui";
import { useCatalog } from "@/lib/catalog";
import { proHref } from "@/lib/routes";
import { colors, radii, shadows } from "@/lib/theme";
import { PhotoCarousel } from "./business-photos";

// Mid-sentence: "Rondebosch, under 1 km away".
export function formatKm(km: number) {
  if (km < 1) return "under 1 km";
  return `${km < 10 ? km.toFixed(1).replace(/\.0$/, "") : Math.round(km)} km`;
}

// "Oct 2026", from a business's join date.
export function sinceText(joined: string) {
  return formatDate(joined).split(" ").slice(1).join(" ");
}

// "8 years experience"
export function yearsText(years: number) {
  return `${years} ${years === 1 ? "year" : "years"} experience`;
}

// A business in a list, like the website's <ProCard> and a venue on
// Fresha: photos to swipe, then the name with its rating, where they are,
// and what they do. No box around it. The whole card opens their page,
// keeping where and when the customer searched for.
export function ProCard({
  business,
  km,
  service: forService,
  href = proHref(business.slug),
  photoHeight = 210,
}: {
  business: Business;
  km?: number;
  // The service searched for, named on the card when the business does it.
  service?: string;
  href?: string;
  photoHeight?: number;
}) {
  const catalog = useCatalog();
  const { focused, focusProps } = useFocusRing();
  const service = getService(catalog, forService && offers(business, forService) ? forService : business.service);
  const reviews = business.rating ? `${business.rating.count} ${business.rating.count === 1 ? "review" : "reviews"}` : "No reviews yet";
  const where = km !== undefined ? `${formatKm(km)} · ${business.base}` : business.base;
  const rated = business.rating ? `Rated ${business.rating.average.toFixed(1)} from ${reviews}` : "No reviews yet";

  return (
    <Pressable
      onPress={() => router.push(href)}
      {...focusProps}
      accessibilityRole="button"
      accessibilityLabel={[business.name, rated, where, service?.pro, business.emergency ? "Emergency call-outs" : ""].filter(Boolean).join(". ")}
      accessibilityHint="Opens their page"
      testID={`pro-${business.slug}`}
      style={({ pressed }) => [{ gap: 10, borderRadius: radii.card, opacity: pressed ? 0.85 : 1 }, focusOutline(focused)]}
    >
      <PhotoCarousel business={business} height={photoHeight}>
        {business.emergency ? (
          <View
            style={{
              position: "absolute",
              top: 10,
              left: 10,
              flexDirection: "row",
              alignItems: "center",
              gap: 4,
              paddingHorizontal: 10,
              paddingVertical: 4,
              borderRadius: radii.full,
              backgroundColor: colors.white,
              ...shadows.card,
            }}
          >
            <Siren size={16} color={colors.danger} />
            <Text size="sm" weight="bold" color="danger">
              Emergency
            </Text>
          </View>
        ) : null}
      </PhotoCarousel>
      <View style={{ gap: 2 }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "flex-start",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          <Text size="lg" weight="bold" style={{ flex: 1, minWidth: 0 }}>
            {business.name}
          </Text>
          {business.rating ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <Star size={18} color={colors.brass} fill={colors.brass} />
              <Text weight="bold" tabular>
                {business.rating.average.toFixed(1)}
              </Text>
            </View>
          ) : null}
        </View>
        <Text color="inkSoft">{where}</Text>
        <Text color="inkSoft">{`${service?.pro ?? "Home services"} · ${reviews}`}</Text>
      </View>
    </Pressable>
  );
}
