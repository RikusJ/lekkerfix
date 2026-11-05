import { Image, Pressable, View } from "react-native";
import { router } from "expo-router";
import { BadgeCheck, Siren, Star } from "lucide-react-native";
import { getService, offers } from "@shared/data";
import { formatMoney } from "@shared/config";
import { formatDate } from "@shared/jobs";
import type { Business } from "@shared/types";
import { Avatar, Text, focusOutline, useFocusRing } from "@/components/ui";
import { photoUri } from "@/lib/api";
import { useCatalog } from "@/lib/catalog";
import { proHref } from "@/lib/routes";
import { colors, radii } from "@/lib/theme";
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
              borderRadius: radii.badge,
              backgroundColor: colors.white,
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
              <Star size={18} color={colors.starEdge} fill={colors.star} />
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

// A business in the results, as a row of the comparison list (Premium Marketplace,
// like the website's <ProRow> on a phone): a square photo, the name and
// where they are, the lowest price on the right, then the rating, the
// distance and how many checks we confirmed. Rows are divided by hairlines.
export function ProRow({
  business,
  km,
  service: forService,
  href = proHref(business.slug),
}: {
  business: Business;
  km?: number;
  service?: string;
  href?: string;
}) {
  const catalog = useCatalog();
  const { focused, focusProps } = useFocusRing();
  const service = getService(catalog, forService && offers(business, forService) ? forService : business.service);
  const photo = business.cover ?? business.photos[0] ?? null;
  const checks = Object.values(business.checks).filter(Boolean).length;
  const from = business.priceFrom;
  const price = from ? `${from.type === "hourly" ? "" : "from "}${formatMoney(from.amount)}${from.type === "hourly" ? " an hour" : ""}` : "Price agreed with you";
  const rated = business.rating
    ? `Rated ${business.rating.average.toFixed(1)} from ${business.rating.count} ${business.rating.count === 1 ? "review" : "reviews"}`
    : "New, no reviews yet";
  const label = [
    business.name,
    `${service?.pro ?? "Home services"} in ${business.base}`,
    business.emergency ? "Emergency call-outs" : "",
    price,
    rated,
    km !== undefined ? `${formatKm(km)} away` : "",
    checks ? `${checks} ${checks === 1 ? "check" : "checks"} confirmed` : "",
  ]
    .filter(Boolean)
    .join(". ");

  return (
    <Pressable
      onPress={() => router.push(href)}
      {...focusProps}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint="Opens their page"
      android_ripple={{ color: colors.pressed }}
      testID={`pro-${business.slug}`}
      style={({ pressed }) => [
        { flexDirection: "row", gap: 14, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: colors.line, backgroundColor: pressed ? colors.sand : undefined },
        focusOutline(focused),
      ]}
    >
      <View style={{ width: 88, height: 88, borderRadius: radii.badge, overflow: "hidden", backgroundColor: colors.sand, alignItems: "center", justifyContent: "center" }}>
        {photo ? (
          <Image source={{ uri: photoUri(photo) }} style={{ width: 88, height: 88 }} resizeMode="cover" />
        ) : (
          <Avatar name={business.name} color={business.color} logo={business.logo} size={48} />
        )}
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
        <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text size="lg" weight="bold">
              {business.name}
            </Text>
            <Text color="inkSoft">{`${service?.pro ?? "Home services"} in ${business.base}`}</Text>
            {business.emergency ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 }}>
                <Siren size={18} color={colors.danger} />
                <Text weight="bold" color="danger">
                  Emergency
                </Text>
              </View>
            ) : null}
          </View>
          <View style={{ alignItems: "flex-end" }}>
            {from ? (
              <>
                <Text color="inkSoft">{from.type === "hourly" ? "per hour" : "from"}</Text>
                <Text size="xl" weight="bold" tabular>
                  {formatMoney(from.amount)}
                </Text>
              </>
            ) : (
              <Text color="inkSoft" align="right">{"Price agreed\nwith you"}</Text>
            )}
          </View>
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 14, rowGap: 4 }}>
          {business.rating ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <Star size={18} color={colors.starEdge} fill={colors.star} />
              <Text weight="bold" tabular>
                {business.rating.average.toFixed(1)}
              </Text>
              <Text color="inkSoft">{`(${business.rating.count})`}</Text>
            </View>
          ) : (
            <Text color="inkSoft">New</Text>
          )}
          {km !== undefined ? <Text color="inkSoft">{formatKm(km)}</Text> : null}
          {checks ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <BadgeCheck size={18} color={colors.seal} strokeWidth={2.25} />
              <Text color="inkSoft">{`${checks} ${checks === 1 ? "check" : "checks"}`}</Text>
            </View>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}
