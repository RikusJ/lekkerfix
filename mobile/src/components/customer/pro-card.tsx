import { View } from "react-native";
import { router } from "expo-router";
import { MapPin, Route, Siren } from "lucide-react-native";
import { getService } from "@shared/data";
import { formatDate } from "@shared/jobs";
import { businessPrice } from "@shared/prices";
import type { Business } from "@shared/types";
import { Avatar, Badge, Card, Text, VerifiedBadges } from "@/components/ui";
import { useCatalog } from "@/lib/catalog";
import { proHref } from "@/lib/routes";
import { colors } from "@/lib/theme";
import { IconLine } from "./parts";

export function formatKm(km: number) {
  if (km < 1) return "Under 1 km";
  return `${km < 10 ? km.toFixed(1).replace(/\.0$/, "") : Math.round(km)} km`;
}

// "Oct 2026", from a business's join date.
export function sinceText(joined: string) {
  return formatDate(joined).split(" ").slice(1).join(" ");
}

// "8 years experience · On LekkerFix since Oct 2026"
export function experienceLine(business: Pick<Business, "yearsExperience" | "joined">) {
  const parts = [];
  if (business.yearsExperience) {
    parts.push(`${business.yearsExperience} ${business.yearsExperience === 1 ? "year" : "years"} experience`);
  }
  parts.push(`On LekkerFix since ${sinceText(business.joined)}`);
  return parts.join(" · ");
}

// A business in a list, like the website's <ProCard>. Opens its profile.
export function ProCard({ business, km }: { business: Business; km?: number }) {
  const catalog = useCatalog();
  const service = getService(catalog, business.service);
  const also = business.services
    .slice(1)
    .map((slug) => getService(catalog, slug)?.name)
    .filter(Boolean);
  const price = businessPrice(business);

  return (
    <Card
      onPress={() => router.push(proHref(business.slug))}
      chevron={false}
      accessibilityLabel={`${business.name}, ${service?.pro ?? "pro"}, ${price.amount}`}
      accessibilityHint="Opens their profile"
      testID={`pro-${business.slug}`}
    >
      <View style={{ flexDirection: "row", gap: 12 }}>
        <Avatar name={business.name} color={business.color} size={48} />
        <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
          <View style={{ gap: 2 }}>
            {service ? (
              <Text size="sm" weight="medium" color="brand600">
                {service.pro}
                {also.length > 0 ? (
                  <Text size="sm" color="inkSoft">
                    {` · Also ${also.join(", ")}`}
                  </Text>
                ) : null}
              </Text>
            ) : null}
            <Text size="lg" weight="semibold">
              {business.name}
            </Text>
          </View>
          {business.emergency ? (
            <Badge tone="danger" icon={Siren}>
              Emergency call-outs
            </Badge>
          ) : null}
          <Text size="sm" color="inkSoft">
            {business.contactName} · {experienceLine(business)}
          </Text>
          <IconLine icon={MapPin}>
            {km !== undefined ? `${business.base}, ${formatKm(km)} away` : `Based in ${business.base}`}
          </IconLine>
          <IconLine icon={Route}>Travels up to {business.radiusKm} km</IconLine>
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
          alignItems: "flex-end",
          justifyContent: "space-between",
          gap: 12,
        }}
      >
        <View style={{ flexShrink: 1 }}>
          <Text size="xl" weight="semibold">
            {price.amount}
          </Text>
          {price.note ? (
            <Text size="xs" color="inkSoft">
              {price.note}
            </Text>
          ) : null}
        </View>
        <Text size="sm" weight="medium" color="brand600">
          View profile
        </Text>
      </View>
    </Card>
  );
}
