// A business's page, like the website's /pros/[slug] and a venue on
// Fresha: their photos to swipe, who they are and the checks we've
// confirmed, tabs that jump to each part, then their services with a Book
// button each, reviews, about and where they work. Book now (the footer)
// books them for anything.
import { useCallback, useRef } from "react";
import { Linking, Pressable, ScrollView, View, type ScrollViewInstance } from "react-native";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { Briefcase, CalendarCheck, Languages, MapPin, Navigation, Route, SearchX, Store, UserRound } from "lucide-react-native";
import { getBusiness, getService, pricesFor } from "@shared/data";
import { placesWithin } from "@shared/places";
import { businessPrice, listingPrice } from "@shared/prices";
import { formatDate } from "@shared/jobs";
import { directionsHref, fullAddress } from "@shared/urls";
import type { Business, Review, Service } from "@shared/types";
import { useResource } from "@/components/business/use-resource";
import { PhotoCarousel } from "@/components/customer/business-photos";
import { sinceText, yearsText } from "@/components/customer/pro-card";
import { IconLine, firstName, useCatalogGate, usePullToRefresh } from "@/components/customer/parts";
import { Avatar, Badge, Button, Card, EmptyState, Heading, RatingLine, Screen, Stars, Text, VerifiedBadges } from "@/components/ui";
import { api } from "@/lib/api";
import { useCatalog, useCatalogState } from "@/lib/catalog";
import { findHref, param, readDay, readLocation, readWhen, requestHref, searchParams, type RequestQuery } from "@/lib/routes";
import { colors, radii, touchTarget } from "@/lib/theme";

// Suburbs named before "and N more".
const MAX_AREAS = 8;

const SECTIONS = [
  { key: "services", label: "Services" },
  { key: "reviews", label: "Reviews" },
  { key: "about", label: "About" },
  { key: "areas", label: "Areas" },
] as const;
type Section = (typeof SECTIONS)[number]["key"];

export default function ProScreen() {
  const catalog = useCatalog();
  const { refresh } = useCatalogState();
  const pull = usePullToRefresh(refresh);
  const gate = useCatalogGate();
  const params = useLocalSearchParams();
  const slug = param(params.slug);
  const location = readLocation(searchParams(params));
  const when = readWhen(searchParams(params));
  const day = readDay(searchParams(params));
  const business = getBusiness(catalog, slug);
  const scroller = useRef<ScrollViewInstance>(null);
  const sectionAt = useRef(new Map<Section, number>());
  const mark = (key: Section) => ({ onLayout: (e: { nativeEvent: { layout: { y: number } } }) => sectionAt.current.set(key, e.nativeEvent.layout.y) });
  const jump = (key: Section) => scroller.current?.scrollTo({ y: Math.max(0, (sectionAt.current.get(key) ?? 0) - 12), animated: true });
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
          message="They may no longer be listed on LekkerFix. Find another business that does the same work."
          action={
            <Button size="lg" onPress={() => router.replace(findHref())}>
              Find a pro
            </Button>
          }
        />
      </Screen>
    );
  }

  const offered = business.services.map((s) => getService(catalog, s)).filter((s): s is Service => Boolean(s));
  const { lat, lng } = business;
  const nearby = lat !== null && lng !== null ? placesWithin({ lat, lng }, business.radiusKm).filter((p) => p.name !== business.base) : [];
  const areas = nearby.slice(0, MAX_AREAS).map((p) => p.name);
  const more = nearby.length - areas.length;
  const price = businessPrice(business);
  const first = firstName(business.contactName);
  // Booking starts with where and when they searched for.
  const book = (query: RequestQuery) => router.push(requestHref({ location, urgency: when || undefined, day, ...query }));

  const listedCount = offered.reduce((n, s) => n + pricesFor(catalog, business, s.slug).length, 0);
  const footer = (
    <>
      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 8 }}>
        <Text color="inkSoft">{listedCount ? `${listedCount} ${listedCount === 1 ? "service" : "services"} listed` : "Prices agreed with you"}</Text>
        <Text color="inkSoft" accessibilityLabel={`Price: ${price.amount}${price.note ? `, ${price.note}` : ""}`}>
          <Text weight="bold" tabular>
            {price.amount}
          </Text>
          {price.note ? ` ${price.note}` : ""}
        </Text>
      </View>
      <Button size="lg" fullWidth onPress={() => book({ service: service.slug, pro: business.slug })} testID="pro-cta">
        Book now
      </Button>
    </>
  );

  return (
    <Screen footer={footer} gap={28} scrollRef={scroller} {...pull} testID="pro">
      <Stack.Screen options={{ title: business.name }} />

      <PhotoCarousel business={business} height={240} testID="pro-photos" />

      <View style={{ gap: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
          <Avatar name={business.name} color={business.color} logo={business.logo} size={56} />
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <Text size="2xl" weight="bold" tracking="tight" accessibilityRole="header">
              {business.name}
            </Text>
            <RatingLine rating={business.rating} />
          </View>
        </View>
        <IconLine icon={MapPin}>
          {business.base}
          <Text weight="bold" color="brand700">{` · ${offered.map((s) => s.pro).join(", ")}`}</Text>
        </IconLine>
        <VerifiedBadges business={business} />
        {business.emergency ? (
          <View style={{ gap: 8 }}>
            <Badge tone="emergency">Emergency call-outs</Badge>
            <Button
              variant="emergency"
              fullWidth
              onPress={() => book({ service: service.slug, pro: business.slug, urgency: "emergency" })}
              accessibilityHint={`Asks ${first} to come out now`}
              testID="pro-emergency"
            >
              Emergency? Book {first} now
            </Button>
          </View>
        ) : null}
      </View>

      <SectionTabs onPick={jump} />

      <View style={{ gap: 16 }} testID="pro-services" {...mark("services")}>
        <View style={{ gap: 4 }}>
          <Heading>Services</Heading>
          <Text color="inkSoft">Choose a service to book a day.</Text>
        </View>
        {offered.map((s) => {
          const listed = pricesFor(catalog, business, s.slug);
          return (
            <View key={s.slug} style={{ gap: 8 }}>
              {offered.length > 1 ? <Heading size="xl">{s.name}</Heading> : null}
              <Card padded={false}>
                {listed.map((l, i) => (
                  <ServiceLine
                    key={l.id}
                    first={i === 0}
                    name={l.name}
                    details={[l.duration, l.description].filter(Boolean).join(" · ")}
                    price={listingPrice(l)}
                    onBook={() => book({ service: s.slug, listing: l.id, pro: business.slug })}
                    testID={`listing-${l.id}`}
                  />
                ))}
                <ServiceLine
                  first={!listed.length}
                  name={listed.length ? "Something else" : s.name}
                  details={listed.length ? `Describe what you need and agree the price with ${first}.` : "Prices agreed with you before any work starts."}
                  onBook={() => book({ service: s.slug, pro: business.slug })}
                  testID={`listing-other-${s.slug}`}
                />
              </Card>
            </View>
          );
        })}
      </View>

      <View {...mark("reviews")}>
        <Reviews business={business} reviews={reviews.data?.reviews ?? []} loading={reviews.loading} />
      </View>

      <View style={{ gap: 10 }} {...mark("about")}>
        <Heading size="xl">About</Heading>
        {business.bio ? <Text>{business.bio}</Text> : null}
        <Card style={{ gap: 10 }} testID="pro-facts">
          <IconLine icon={UserRound}>{business.contactName}</IconLine>
          <IconLine icon={CalendarCheck}>On LekkerFix since {sinceText(business.joined)}</IconLine>
          {business.yearsExperience ? <IconLine icon={Briefcase}>{yearsText(business.yearsExperience)}</IconLine> : null}
          {business.languages.length > 0 ? <IconLine icon={Languages}>Speaks {business.languages.join(", ")}</IconLine> : null}
        </Card>
      </View>

      {business.address ? (
        <View style={{ gap: 8 }} testID="pro-address">
          <Heading size="xl">Address</Heading>
          <Card style={{ gap: 12 }}>
            <IconLine icon={Store} color="ink">
              {fullAddress(business)}
            </IconLine>
            <Button
              variant="secondary"
              icon={Navigation}
              onPress={() => void Linking.openURL(directionsHref(business))}
              accessibilityHint="Opens Google Maps"
            >
              Get directions
            </Button>
          </Card>
        </View>
      ) : null}

      <View style={{ gap: 8 }} {...mark("areas")}>
        <Heading size="xl">Areas covered</Heading>
        <IconLine icon={Route} color="ink">
          {`Travels up to ${business.radiusKm} km from ${business.base}`}
          {areas.length ? `, including ${areas.join(", ")}${more > 0 ? ` and ${more} more` : ""}.` : "."}
        </IconLine>
      </View>

      <Text color="inkSoft" align="center">
        Booking is free. You choose the day, {first} confirms the time, and you pay {first} directly once it&apos;s done.
      </Text>
    </Screen>
  );
}

// One service on their menu: its name, details and price, and Book.
function ServiceLine({
  first,
  name,
  details,
  price,
  onBook,
  testID,
}: {
  first: boolean;
  name: string;
  details?: string;
  price?: string;
  onBook: () => void;
  testID: string;
}) {
  return (
    <View
      style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 16, borderTopWidth: first ? 0 : 1, borderTopColor: colors.line }}
      testID={testID}
    >
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text size="lg" weight="bold">
          {name}
        </Text>
        {details ? <Text color="inkSoft">{details}</Text> : null}
        {price ? (
          <Text weight="bold" tabular>
            {price}
          </Text>
        ) : null}
      </View>
      <Button size="sm" variant="secondary" onPress={onBook} accessibilityLabel={`Book ${name}`} testID={`${testID}-book`}>
        Book
      </Button>
    </View>
  );
}

// Pills that jump down to each part of the page, like Fresha's tabs.
function SectionTabs({ onPick }: { onPick: (key: Section) => void }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityLabel="Jump to"
      style={{ marginHorizontal: -16 }}
      contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 4, gap: 8 }}
    >
      {SECTIONS.map(({ key, label }) => (
        <Pressable
          key={key}
          onPress={() => onPick(key)}
          accessibilityRole="button"
          accessibilityLabel={`Jump to ${label}`}
          testID={`pro-tab-${key}`}
          style={({ pressed }) => ({
            minHeight: touchTarget,
            paddingHorizontal: 18,
            justifyContent: "center",
            borderRadius: radii.full,
            borderWidth: 1,
            borderColor: colors.line,
            backgroundColor: pressed ? colors.sand : colors.white,
          })}
        >
          <Text weight="bold">{label}</Text>
        </Pressable>
      ))}
    </ScrollView>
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
