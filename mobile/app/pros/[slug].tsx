// A business's profile, like the website's /pros/[slug]: who they are,
// their photos, the checks we've confirmed, their services and prices,
// reviews, and where they work. Choose them for a listed service, or send
// them a request for anything else (the footer button).
import { useCallback } from "react";
import { Image, ScrollView, View } from "react-native";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { Briefcase, CalendarCheck, Languages, MapPin, Route, SearchX } from "lucide-react-native";
import { getBusiness, getService, listingsOf } from "@shared/data";
import { placesWithin } from "@shared/places";
import { businessPrice, listingPrice } from "@shared/prices";
import { formatDate } from "@shared/jobs";
import type { Business, Review, Service } from "@shared/types";
import { useResource } from "@/components/business/use-resource";
import { businessPictures } from "@/components/customer/business-photos";
import { sinceText, yearsText } from "@/components/customer/pro-card";
import { IconLine, firstName, useCatalogGate, usePullToRefresh } from "@/components/customer/parts";
import { Avatar, Badge, Button, Card, EmptyState, Heading, RatingLine, Screen, Stars, Text, VerifiedBadges } from "@/components/ui";
import { api, photoUri } from "@/lib/api";
import { useCatalog, useCatalogState } from "@/lib/catalog";
import { findHref, param, requestHref } from "@/lib/routes";
import { colors, radii } from "@/lib/theme";

// Suburbs named before "and N more".
const MAX_AREAS = 8;

function ctaLabel(business: Business) {
  return `Choose ${firstName(business.contactName)}`;
}

export default function ProScreen() {
  const catalog = useCatalog();
  const { refresh } = useCatalogState();
  const pull = usePullToRefresh(refresh);
  const gate = useCatalogGate();
  const slug = param(useLocalSearchParams().slug);
  const business = getBusiness(catalog, slug);
  const service = business && (getService(catalog, business.service) ?? getService(catalog, business.services[0]));
  // The latest reviews, which the catalog doesn't carry. The page shows
  // without them while they load.
  const reviews = useResource(
    useCallback(() => (slug ? api.getBusinessPage(slug) : Promise.resolve({ reviews: [] as Review[] })), [slug]),
    { reloadOnFocus: false },
  );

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
          message="They may no longer be listed on LekkerFix. Find another pro, or ask for help and choose from businesses nearby."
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
        {ctaLabel(business)}
      </Button>
    </>
  );

  return (
    <Screen footer={footer} gap={28} {...pull} testID="pro">
      <Stack.Screen options={{ title: business.name }} />

      <View style={{ gap: 14 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
          <Avatar name={business.name} color={business.color} logo={business.logo} size={72} />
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
        <RatingLine rating={business.rating} />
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

      <Gallery business={business} />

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
            <Text color="inkSoft">Choose one of these, or ask them for anything else.</Text>
            <Card padded={false}>
              {listings.map((l, i) => {
                const listingService = getService(catalog, l.service);
                const details = [offered.length > 1 ? listingService?.name : undefined, l.duration].filter(Boolean);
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
                        accessibilityLabel={`Choose ${l.name}`}
                        testID={`listing-${l.id}-book`}
                      >
                        Choose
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
              {business.name} hasn&apos;t listed prices yet. Send them your request and agree the price directly.
            </Text>
          </Card>
        )}
      </View>

      <Reviews business={business} reviews={reviews.data?.reviews ?? []} loading={reviews.loading} />

      <View style={{ gap: 8 }}>
        <Heading size="xl">Areas covered</Heading>
        <IconLine icon={MapPin} color="ink">
          {`Travels up to ${business.radiusKm} km from ${business.base}`}
          {areas.length ? `, including ${areas.join(", ")}${more > 0 ? ` and ${more} more` : ""}.` : "."}
        </IconLine>
      </View>

      <Text color="inkSoft" align="center">
        Asking is free. Only {first} gets your request. They accept it with a day and time, you can call, WhatsApp or message
        them, and you pay {first} directly.
      </Text>
    </Screen>
  );
}

// Their cover and work photos: the first one large, the rest in a row to
// swipe through.
function Gallery({ business }: { business: Business }) {
  const all = businessPictures(business);
  if (!all.length) return null;
  const [first, ...rest] = all;
  return (
    <View style={{ gap: 8 }} accessibilityLabel={`Photos from ${business.name}`} testID="pro-photos">
      <Image
        source={{ uri: photoUri(first) }}
        accessibilityLabel={`Photo 1 from ${business.name}`}
        style={{ width: "100%", aspectRatio: 16 / 10, borderRadius: radii.card, backgroundColor: colors.sand }}
        resizeMode="cover"
      />
      {rest.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {rest.map((src, i) => (
            <Image
              key={src}
              source={{ uri: photoUri(src) }}
              accessibilityLabel={`Photo ${i + 2} from ${business.name}`}
              style={{ width: 132, height: 100, borderRadius: radii.input, backgroundColor: colors.sand }}
              resizeMode="cover"
            />
          ))}
        </ScrollView>
      ) : null}
    </View>
  );
}

function Reviews({ business, reviews, loading }: { business: Business; reviews: Review[]; loading: boolean }) {
  return (
    <View style={{ gap: 10 }} testID="pro-reviews">
      <Heading size="xl" action={<RatingLine rating={business.rating} />}>
        Reviews
      </Heading>
      {reviews.length ? (
        reviews.map((r, i) => (
          <Card key={i} style={{ gap: 8 }}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              <Stars value={r.rating} />
              <Text color="inkSoft">
                {r.author || "A customer"} · {formatDate(r.createdAt)}
              </Text>
            </View>
            {r.body ? <Text>{r.body}</Text> : null}
          </Card>
        ))
      ) : loading ? null : (
        <Card tone="sand">
          <Text>No reviews yet. Customers can review {business.name} once a job is done.</Text>
        </Card>
      )}
    </View>
  );
}
