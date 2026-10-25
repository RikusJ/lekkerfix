// A business's profile, like the website's /pros/[slug]: who they are,
// the checks we've confirmed, their services and prices, and where they
// work. Book a listed service, or ask them for a quote (the footer button).
import { View } from "react-native";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { Briefcase, CalendarCheck, Languages, MapPin, Route, SearchX } from "lucide-react-native";
import { getBusiness, getService, listingsOf } from "@shared/data";
import { placesWithin } from "@shared/places";
import { businessPrice, listingPrice } from "@shared/prices";
import type { Business, Service } from "@shared/types";
import { sinceText, yearsText } from "@/components/customer/pro-card";
import { IconLine, firstName, useCatalogGate, usePullToRefresh } from "@/components/customer/parts";
import { Avatar, Badge, Button, Card, EmptyState, Heading, Screen, Text, VerifiedBadges } from "@/components/ui";
import { useCatalog, useCatalogState } from "@/lib/catalog";
import { findHref, param, requestHref } from "@/lib/routes";
import { colors } from "@/lib/theme";

// Suburbs named before "and N more".
const MAX_AREAS = 8;

function ctaLabel(business: Business, service: Service) {
  const first = firstName(business.contactName);
  return service.booking === "visit" ? `Book ${first}` : `Get a quote from ${first}`;
}

export default function ProScreen() {
  const catalog = useCatalog();
  const { refresh } = useCatalogState();
  const pull = usePullToRefresh(refresh);
  const gate = useCatalogGate();
  const slug = param(useLocalSearchParams().slug);
  const business = getBusiness(catalog, slug);
  const service = business && (getService(catalog, business.service) ?? getService(catalog, business.services[0]));

  if (gate) {
    return (
      <Screen scroll={false}>
        <Stack.Screen options={{ title: "" }} />
        {gate}
      </Screen>
    );
  }

  if (!business || !service) {
    return (
      <Screen {...pull}>
        <Stack.Screen options={{ title: "Pro not found" }} />
        <EmptyState
          icon={SearchX}
          title="We couldn't find this pro"
          message="They may no longer be listed on LekkerFix. Find another pro, or ask for help and businesses nearby will reply."
          action={
            <View style={{ gap: 8, alignItems: "center" }}>
              <Button size="lg" onPress={() => router.replace(findHref())}>
                Find a pro
              </Button>
              <Button variant="secondary" onPress={() => router.replace(requestHref())}>
                Ask for help
              </Button>
            </View>
          }
        />
      </Screen>
    );
  }

  const offered = business.services.map((s) => getService(catalog, s)).filter((s): s is Service => Boolean(s));
  const listings = listingsOf(catalog, business);
  const { lat, lng } = business;
  const nearby = lat !== null && lng !== null ? placesWithin({ lat, lng }, business.radiusKm).filter((p) => p.name !== business.base) : [];
  const areas = nearby.slice(0, MAX_AREAS).map((p) => p.name);
  const more = nearby.length - areas.length;
  const price = businessPrice(business);
  const first = firstName(business.contactName);

  const footer = (
    <>
      <Text color="inkSoft" accessibilityLabel={`Price: ${price.amount}${price.note ? `, ${price.note}` : ""}`}>
        <Text size="lg" weight="bold" tabular>
          {price.amount}
        </Text>
        {price.note ? ` ${price.note}` : ""}
      </Text>
      <Button size="lg" fullWidth onPress={() => router.push(requestHref({ service: service.slug, pro: business.slug }))} testID="pro-cta">
        {ctaLabel(business, service)}
      </Button>
    </>
  );

  return (
    <Screen footer={footer} gap={28} {...pull} testID="pro">
      <Stack.Screen options={{ title: business.name }} />

      <View style={{ gap: 14 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
          <Avatar name={business.name} color={business.color} size={72} />
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <Text weight="bold" color="brand700">
              {service.pro}
            </Text>
            <Text size="2xl" weight="bold" tracking="tight" accessibilityRole="header">
              {business.name}
            </Text>
          </View>
        </View>
        <Text color="inkSoft">
          {business.contactName} · based in {business.base}
        </Text>
        <VerifiedBadges business={business} />
        {business.emergency ? (
          <View style={{ gap: 8 }}>
            <Badge tone="emergency">Emergency call-outs</Badge>
            <Button
              variant="emergency"
              fullWidth
              onPress={() => router.push(requestHref({ service: service.slug, pro: business.slug, urgency: "emergency" }))}
              accessibilityHint={`Asks ${first} for urgent help`}
              testID="pro-emergency"
            >
              Emergency? Ask {first} now
            </Button>
          </View>
        ) : null}
      </View>

      <Card style={{ gap: 10 }} testID="pro-facts">
        <IconLine icon={CalendarCheck}>On LekkerFix since {sinceText(business.joined)}</IconLine>
        {business.yearsExperience ? <IconLine icon={Briefcase}>{yearsText(business.yearsExperience)}</IconLine> : null}
        <IconLine icon={Route}>Travels up to {business.radiusKm} km</IconLine>
        {business.languages.length > 0 ? <IconLine icon={Languages}>Speaks {business.languages.join(", ")}</IconLine> : null}
      </Card>

      {offered.length > 1 ? (
        <View style={{ gap: 10 }}>
          <Heading size="xl">What they do</Heading>
          <View accessibilityRole="list" style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {offered.map((s, i) => (
              <Badge key={s.slug} tone={i === 0 ? "brand" : "neutral"}>
                {s.name}
              </Badge>
            ))}
          </View>
        </View>
      ) : null}

      {business.bio ? (
        <View style={{ gap: 8 }}>
          <Heading size="xl">About</Heading>
          <Text>{business.bio}</Text>
        </View>
      ) : null}

      <View style={{ gap: 10 }}>
        <Heading size="xl">Services and prices</Heading>
        {listings.length ? (
          <>
            <Text color="inkSoft">Book one of these, or ask for a quote for anything else.</Text>
            <Card padded={false}>
              {listings.map((l, i) => {
                const listingService = getService(catalog, l.service);
                const details = [offered.length > 1 ? listingService?.name : undefined, l.duration].filter(Boolean);
                const quote = l.priceType === "quote";
                return (
                  <View key={l.id} style={{ gap: 10, padding: 16, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }} testID={`listing-${l.id}`}>
                    <View style={{ gap: 2 }}>
                      <Text size="lg" weight="bold">
                        {l.name}
                      </Text>
                      {details.length > 0 ? <Text color="inkSoft">{details.join(" · ")}</Text> : null}
                      {l.description ? <Text color="inkSoft">{l.description}</Text> : null}
                    </View>
                    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", columnGap: 16, rowGap: 8 }}>
                      <Text size="lg" weight="bold" tabular>
                        {listingPrice(l)}
                      </Text>
                      <Button
                        size="sm"
                        variant="secondary"
                        onPress={() => router.push(requestHref({ service: l.service, listing: l.id, pro: business.slug }))}
                        accessibilityLabel={`${quote ? "Get a quote for" : "Book"} ${l.name}`}
                        testID={`listing-${l.id}-book`}
                      >
                        {quote ? "Get a quote" : "Book"}
                      </Button>
                    </View>
                  </View>
                );
              })}
            </Card>
          </>
        ) : (
          <Card tone="sand">
            <Text>
              {business.name} hasn&apos;t listed prices yet. Ask for a quote and {first} will send you one.
            </Text>
          </Card>
        )}
      </View>

      <View style={{ gap: 8 }}>
        <Heading size="xl">Areas covered</Heading>
        <IconLine icon={MapPin} color="ink">
          {`Travels up to ${business.radiusKm} km from ${business.base}`}
          {areas.length ? `, including ${areas.join(", ")}${more > 0 ? ` and ${more} more` : ""}.` : "."}
        </IconLine>
      </View>

      <Text color="inkSoft" align="center">
        Asking is free. You agree on the price before any work starts, and pay {first} directly.
      </Text>
    </Screen>
  );
}
