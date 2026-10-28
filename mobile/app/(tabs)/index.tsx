// The home screen. From the top: who you are (the sign-up choice, or a slim
// bar once logged in), the one main action, "What do you need help with?"
// with what, where and when, then popular services (every service a
// tap away), a few services to book at a set price, how it works, the
// checks every business passes and the newest businesses. Only real
// LekkerFix data: sections with nothing in them are left out.
import { useEffect, useState } from "react";
import { View, useWindowDimensions } from "react-native";
import { router, useLocalSearchParams, useNavigation } from "expo-router";
import { CircleCheck, Search } from "lucide-react-native";
import { site } from "@shared/config";
import { businessesFor, businessOf, getService, groups, servicesInGroup } from "@shared/data";
import { listingPrice } from "@shared/prices";
import type { Catalog, Listing, LocationValue, Service } from "@shared/types";
import { AccountChoice } from "@/components/customer/account-choice";
import { ProCard } from "@/components/customer/pro-card";
import { locationToSend } from "@/components/customer/search-bar";
import { NotSetUpNotice, ServiceTiles, topServices, useCatalogGate, usePullToRefresh } from "@/components/customer/parts";
import {
  Button,
  Card,
  Chips,
  Heading,
  LocationField,
  Notice,
  Screen,
  ServiceDisc,
  ServiceSearchField,
  Text,
  useLargeText,
  type ServiceSearchValue,
} from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useCatalog, useCatalogState } from "@/lib/catalog";
import { businessHref, findHref, param, proHref, requestHref, whenOptions, type When } from "@/lib/routes";
import { colors, radii } from "@/lib/theme";

const BOOKABLE_ROWS = 4;
const NEW_BUSINESSES = 3;

// One-time messages for links like "/?notice=account-deleted".
const notices: Record<string, string> = {
  "account-deleted": "Your account is deleted. Thanks for being part of LekkerFix.",
};

const steps = [
  { title: "Search", text: "Say what you need, with your suburb and when." },
  { title: "Choose a business", text: "Compare checked local businesses by their prices, photos and reviews, and pick a service." },
  { title: "Book a day", text: "Choose the day and time of day. They confirm the time, and you pay them directly once it's done." },
];

const checks = [
  "Approved by a person before it appears",
  "Licences and insurance confirmed where needed",
  "Your number only goes to the business you choose",
];

// Listings people can book at a set price, one per business so a single
// business doesn't fill the section.
function bookableListings(catalog: Catalog) {
  const seen = new Set<string>();
  return catalog.listings
    .filter((l) => l.priceType !== "quote")
    .filter((l) => {
      if (seen.has(l.businessId)) return false;
      seen.add(l.businessId);
      return true;
    })
    .slice(0, BOOKABLE_ROWS);
}

export default function HomeScreen() {
  const catalog = useCatalog();
  const { refresh } = useCatalogState();
  const pull = usePullToRefresh(refresh);
  const gate = useCatalogGate();
  const { session } = useAuth();
  const params = useLocalSearchParams();
  const navigation = useNavigation();
  const [notice, setNotice] = useState<string | null>(null);

  // Show a one-time notice, then drop it from the params.
  const noticeKey = param(params.notice);
  useEffect(() => {
    if (!noticeKey) return;
    if (Object.hasOwn(notices, noticeKey)) setNotice(notices[noticeKey]);
    // Through the screen's own navigation: router.setParams throws when the
    // link opened the app straight onto this screen.
    navigation.setParams({ notice: undefined } as never);
  }, [noticeKey, navigation]);

  const bookable = bookableListings(catalog);
  const listed = catalog.businesses.length;

  return (
    <Screen gap={32} {...pull} testID="home">
      {notice ? <Notice tone="success">{notice}</Notice> : null}
      <AccountChoice />
      <AskCard />

      {gate ?? (
        <>
          {!catalog.configured ? <NotSetUpNotice /> : null}
          <PopularServices catalog={catalog} />

          {bookable.length > 0 ? (
            <View style={{ gap: 12 }}>
              <View style={{ gap: 4 }}>
                <Heading>Book at a set price</Heading>
                <Text color="inkSoft">The price is set. Pick a time and the business confirms.</Text>
              </View>
              {bookable.map((listing) => (
                <BookableRow key={listing.id} catalog={catalog} listing={listing} />
              ))}
            </View>
          ) : null}

          <View style={{ gap: 12 }}>
            <Heading>How it works</Heading>
            {steps.map((s, i) => (
              <Card key={s.title}>
                <View style={{ flexDirection: "row", gap: 14 }}>
                  <View
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                    style={{ width: 40, height: 40, borderRadius: radii.full, backgroundColor: colors.brand600, alignItems: "center", justifyContent: "center" }}
                  >
                    <Text size="lg" weight="bold" style={{ color: colors.white }}>
                      {i + 1}
                    </Text>
                  </View>
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <Text size="lg" weight="bold" accessibilityLabel={`Step ${i + 1}: ${s.title}`}>
                      {s.title}
                    </Text>
                    <Text color="inkSoft">{s.text}</Text>
                  </View>
                </View>
              </Card>
            ))}
          </View>

          <Card tone="leaf" style={{ gap: 10 }} testID="home-checks">
            <Text size="lg" weight="bold" color="successInk" accessibilityRole="header">
              Every business is checked by our team
            </Text>
            {checks.map((line) => (
              <View key={line} style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
                <View style={{ paddingTop: 2 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                  <CircleCheck size={22} color={colors.success} />
                </View>
                <Text color="successInk" style={{ flex: 1 }}>
                  {line}
                </Text>
              </View>
            ))}
          </Card>

          {!session ? <Notice tone="sand">Requests you send are saved on this phone. Sign up to see them on any device.</Notice> : null}

          {listed > 0 ? (
            <View style={{ gap: 12 }}>
              <View style={{ gap: 4 }}>
                <Heading
                  action={
                    <Button variant="ghost" size="sm" onPress={() => router.push(findHref())} testID="see-all-pros">
                      See all pros
                    </Button>
                  }
                >
                  {`New on ${site.name}`}
                </Heading>
                <Text color="inkSoft">
                  {`${listed} checked ${listed === 1 ? "business" : "businesses"} in ${site.city}. These joined most recently.`}
                </Text>
              </View>
              {catalog.businesses.slice(0, NEW_BUSINESSES).map((b) => (
                <ProCard key={b.slug} business={b} />
              ))}
            </View>
          ) : null}

          {!session ? <BusinessBand /> : null}
        </>
      )}
    </Screen>
  );
}

// The main action, like Fresha's search: what they need, where and when,
// then Search (the businesses that do it there) or Emergency (businesses
// that come out now).
function AskCard() {
  const catalog = useCatalog();
  const [what, setWhat] = useState<ServiceSearchValue>({ q: "" });
  const [where, setWhere] = useState<LocationValue>({ label: "" });
  const [when, setWhen] = useState<When>("");
  // Side by side, "Emergency" wraps on narrow phones (360dp), so the two
  // buttons stack there and with large text, Search first.
  const large = useLargeText();
  const { width } = useWindowDimensions();
  const stack = large || width < 380;

  function search(value: ServiceSearchValue = what, soon: When = when) {
    const location = locationToSend(where);
    if (value.listing) {
      router.push(requestHref({ service: value.service, listing: value.listing, pro: value.pro, location, urgency: soon || undefined }));
      return;
    }
    if (value.pro) {
      router.push(proHref(value.pro, { location, when: soon }));
      return;
    }
    router.push(findHref({ service: value.service, q: value.q.trim() || undefined, location, when: soon }, catalog));
  }

  function change(value: ServiceSearchValue) {
    setWhat(value);
    // Picking a business opens their page.
    if (value.pro && !value.listing) search(value);
  }

  return (
    <Card panel accessibilityRole="search" style={{ gap: 16 }} testID="home-ask-card">
      <Text size="2xl" weight="bold" tracking="tight" accessibilityRole="header">
        What do you need help with?
      </Text>
      <ServiceSearchField label="What do you need?" value={what} onChange={change} onSubmit={search} testID="home-search-what" />
      <LocationField label="Where?" value={where} onChange={setWhere} onSubmit={() => search()} testID="home-search-where" />
      <Chips
        label="When?"
        options={whenOptions.map((o) => ({ value: o.value, label: o.label }))}
        value={when}
        onChange={(value) => setWhen(value ?? "")}
        required
      />
      <View style={{ flexDirection: stack ? "column" : "row", gap: 10 }}>
        <Button size="lg" icon={Search} fullWidth style={stack ? undefined : { flex: 1.25 }} onPress={() => search()} testID="home-ask">
          Search
        </Button>
        <Button
          size="lg"
          variant="emergency"
          fullWidth
          style={stack ? undefined : { flex: 1 }}
          onPress={() => search(what, "emergency")}
          accessibilityHint="Shows businesses nearby that come out for emergencies"
          testID="emergency"
        >
          Emergency
        </Button>
      </View>
    </Card>
  );
}

// Eight services, and every other one a tap away, grouped like the website.
function PopularServices({ catalog }: { catalog: Catalog }) {
  const [all, setAll] = useState(false);
  const tiles = topServices(catalog);
  if (!tiles.length) return null;
  const rest = (group: (typeof groups)[number]) => servicesInGroup(catalog, group.slug).filter((s) => !tiles.includes(s));
  const hint = (s: Service) => {
    const n = businessesFor(catalog, s.slug).length;
    return n ? `${n} ${n === 1 ? "business" : "businesses"} listed` : undefined;
  };
  const open = (s: Service) => router.push(findHref({ service: s.slug }));

  return (
    <View style={{ gap: 12 }}>
      <Heading>Popular services</Heading>
      <ServiceTiles services={tiles} onPick={open} hint={hint} testIDPrefix="service" />
      {all
        ? groups.map((g) => {
            const list = rest(g);
            if (!list.length) return null;
            return (
              <View key={g.slug} style={{ gap: 10, marginTop: 8 }}>
                <Heading size="xl">{g.name}</Heading>
                <ServiceTiles services={list} onPick={open} hint={hint} testIDPrefix="service" />
              </View>
            );
          })
        : null}
      <Button
        variant="secondary"
        size="lg"
        fullWidth
        onPress={() => setAll((a) => !a)}
        accessibilityHint={all ? "Hides the extra services" : "Shows every service, by group"}
        testID="home-all-services"
      >
        {all ? "Show fewer services" : `See all ${catalog.services.length} services`}
      </Button>
    </View>
  );
}

function BookableRow({ catalog, listing }: { catalog: Catalog; listing: Listing }) {
  const service = getService(catalog, listing.service);
  const business = businessOf(catalog, listing);
  if (!service || !business) return null;
  const price = listingPrice(listing);
  return (
    <Card
      onPress={() => router.push(requestHref({ service: service.slug, listing: listing.id, pro: business.slug }))}
      accessibilityLabel={`Book ${listing.name} with ${business.name}, ${price}`}
      testID={`book-${listing.id}`}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <ServiceDisc icon={service.icon} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text size="lg" weight="bold">
            {listing.name}
          </Text>
          <Text color="inkSoft">
            {business.name}
            {listing.duration ? ` · ${listing.duration}` : ""}
          </Text>
          <Text weight="bold" tabular style={{ marginTop: 2 }}>
            {price}
          </Text>
        </View>
      </View>
    </Card>
  );
}

// The invitation to businesses, last on the page.
function BusinessBand() {
  return (
    <View style={{ backgroundColor: colors.brand700, borderRadius: radii.panel, padding: 20, gap: 12 }} testID="home-business-band">
      <Text size="2xl" weight="bold" tracking="tight" style={{ color: colors.white }} accessibilityRole="header">
        Do you offer a home service?
      </Text>
      <Text style={{ color: colors.onDark }}>Show your prices and photos, and get requests from people nearby on your phone. Free to join.</Text>
      <Button variant="light" size="lg" fullWidth onPress={() => router.push(businessHref.signup)} testID="home-business-signup">
        Sign up as a Contractor or Business
      </Button>
    </View>
  );
}
