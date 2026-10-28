import { View } from "react-native";
import { router } from "expo-router";
import { MapPin } from "lucide-react-native";
import { getService } from "@shared/data";
import { formatDate } from "@shared/jobs";
import { businessPrice } from "@shared/prices";
import type { Business } from "@shared/types";
import { Avatar, Badge, Card, RatingLine, Text, VerifiedBadges } from "@/components/ui";
import { useCatalog } from "@/lib/catalog";
import { proHref } from "@/lib/routes";
import { colors } from "@/lib/theme";
import { PhotoStrip } from "./business-photos";
import { IconLine } from "./parts";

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

// A business in a list, like the website's <ProCard>: their photos, the
// trade, the name, the rating, where they are, the checks we've confirmed
// and the price. The whole card opens their profile ("See their profile ›").
export function ProCard({ business, km }: { business: Business; km?: number }) {
  const catalog = useCatalog();
  const service = getService(catalog, business.service);
  const also = business.services
    .slice(1)
    .map((slug) => getService(catalog, slug)?.name)
    .filter(Boolean);
  const price = businessPrice(business);
  const rated = business.rating ? `Rated ${business.rating.average.toFixed(1)} from ${business.rating.count} reviews` : "New on LekkerFix";
  const where = km !== undefined ? `${business.base}, ${formatKm(km)} away` : `Based in ${business.base}`;

  return (
    <Card
      onPress={() => router.push(proHref(business.slug))}
      chevron={false}
      accessibilityLabel={[business.name, service?.pro, rated, where, `${price.amount}${price.note ? ` ${price.note}` : ""}`].filter(Boolean).join(". ")}
      accessibilityHint="Opens their profile"
      padded={false}
      testID={`pro-${business.slug}`}
    >
      <PhotoStrip business={business} height={130} />
      <View style={{ padding: 16 }}>
        <View style={{ flexDirection: "row", gap: 12 }}>
          <Avatar name={business.name} color={business.color} logo={business.logo} size={48} />
          <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
            <View style={{ gap: 2 }}>
              {service ? (
                <Text weight="bold" color="brand700">
                  {service.pro}
                  {also.length > 0 ? (
                    <Text weight="normal" color="inkSoft">
                      {` · Also ${also.join(", ")}`}
                    </Text>
                  ) : null}
                </Text>
              ) : null}
              <Text size="xl" weight="bold">
                {business.name}
              </Text>
              <Text color="inkSoft">
                {business.contactName}
                {business.yearsExperience ? ` · ${yearsText(business.yearsExperience)}` : ""}
              </Text>
            </View>
            <RatingLine rating={business.rating} />
            {business.emergency ? <Badge tone="emergency">Emergency call-outs</Badge> : null}
            <IconLine icon={MapPin}>{where}</IconLine>
            <VerifiedBadges business={business} compact />
          </View>
        </View>
        <View
          style={{
            marginTop: 12,
            paddingTop: 12,
            borderTopWidth: 1,
            borderTopColor: colors.line,
            flexDirection: "row",
            flexWrap: "wrap",
            alignItems: "flex-end",
            justifyContent: "space-between",
            columnGap: 12,
            rowGap: 4,
          }}
        >
          <View style={{ flexShrink: 1 }}>
            <Text size="xl" weight="bold" tabular>
              {price.amount}
            </Text>
            {price.note ? <Text color="inkSoft">{price.note}</Text> : null}
          </View>
          <Text weight="bold" color="brand700">
            See their profile ›
          </Text>
        </View>
      </View>
    </Card>
  );
}
