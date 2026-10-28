import { View } from "react-native";
import { router } from "expo-router";
import { MapPin } from "lucide-react-native";
import { getService, listingsOf, offers, pricesFor } from "@shared/data";
import { formatDate } from "@shared/jobs";
import { listingPrice } from "@shared/prices";
import type { Business } from "@shared/types";
import { Badge, Card, RatingLine, Text, VerifiedBadges } from "@/components/ui";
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

// A business in a list, like the website's <ProCard> and a venue on
// Fresha: big photos, the name, rating and area, then a few of its services
// with their prices. The whole card opens their page, keeping where and
// when the customer searched for.
export function ProCard({
  business,
  km,
  service: forService,
  href = proHref(business.slug),
}: {
  business: Business;
  km?: number;
  // The service searched for, whose prices come first.
  service?: string;
  href?: string;
}) {
  const catalog = useCatalog();
  const service = getService(catalog, forService && offers(business, forService) ? forService : business.service);
  const all = listingsOf(catalog, business);
  const first = service ? pricesFor(catalog, business, service.slug) : [];
  const shown = [...first, ...all.filter((l) => !first.includes(l))].slice(0, 3);
  const rated = business.rating ? `Rated ${business.rating.average.toFixed(1)} from ${business.rating.count} reviews` : "New on LekkerFix";
  const where = km !== undefined ? `${business.base} · ${formatKm(km)} away` : business.base;
  const more = all.length > shown.length ? `See all ${all.length} services ›` : "See their page ›";

  return (
    <Card
      onPress={() => router.push(href)}
      chevron={false}
      accessibilityLabel={[business.name, rated, where, service?.pro, ...shown.map((l) => `${l.name}, ${listingPrice(l)}`)].filter(Boolean).join(". ")}
      accessibilityHint="Opens their page"
      padded={false}
      testID={`pro-${business.slug}`}
    >
      <View>
        <PhotoStrip business={business} height={170} />
        {business.emergency ? (
          <View style={{ position: "absolute", top: 10, left: 10 }}>
            <Badge tone="emergency">Emergency call-outs</Badge>
          </View>
        ) : null}
      </View>
      <View style={{ padding: 16, gap: 4 }}>
        <Text size="xl" weight="bold">
          {business.name}
        </Text>
        <RatingLine rating={business.rating} />
        <IconLine icon={MapPin}>
          {where}
          {service ? (
            <Text weight="bold" color="brand700">
              {` · ${service.pro}`}
            </Text>
          ) : null}
        </IconLine>
        <View style={{ marginTop: 4 }}>
          <VerifiedBadges business={business} compact />
        </View>
        <View style={{ marginTop: 8, borderTopWidth: 1, borderTopColor: colors.line }}>
          {shown.length > 0 ? (
            shown.map((l) => (
              <View
                key={l.id}
                style={{ flexDirection: "row", justifyContent: "space-between", gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line }}
              >
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text weight="bold">{l.name}</Text>
                  {l.duration ? <Text color="inkSoft">{l.duration}</Text> : null}
                </View>
                <Text weight="bold" tabular>
                  {listingPrice(l)}
                </Text>
              </View>
            ))
          ) : (
            <Text color="inkSoft" style={{ paddingTop: 10 }}>
              Prices agreed with you before any work starts.
            </Text>
          )}
        </View>
        <Text weight="bold" color="brand700" style={{ marginTop: 8 }}>
          {more}
        </Text>
      </View>
    </Card>
  );
}
