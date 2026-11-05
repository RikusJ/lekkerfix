// The home screen (Premium Marketplace, like the website's): the navy hero with one
// search (what, where and when), then who you are (the sign-up choice, or a
// slim bar once logged in), the newest businesses to swipe through, popular
// services (every service a tap away), typical prices, how it works and the
// checks every business passes. Only real LekkerFix data: sections with
// nothing in them are left out.
import { useEffect, useState, type ReactNode } from "react";
import { Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import { router, useLocalSearchParams, useNavigation } from "expo-router";
import { BadgeCheck, ChevronRight, IdCard, Lock, Search, UserCheck, type LucideIcon } from "lucide-react-native";
import { site } from "@shared/config";
import { businessesFor, groups, servicesInGroup } from "@shared/data";
import { typicalPrices } from "@shared/search";
import type { Catalog, LocationValue, Service } from "@shared/types";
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
  ServiceSearchField,
  Text,
  focusOutline,
  useFocusRing,
  useLargeText,
  type ServiceSearchValue,
} from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useCatalog, useCatalogState } from "@/lib/catalog";
import { businessHref, findHref, param, proHref, requestHref, whenOptions, type When } from "@/lib/routes";
import { colors, gutter, radii, touchTarget } from "@/lib/theme";

const NEW_BUSINESSES = 6;

// One-time messages for links like "/?notice=account-deleted".
const notices: Record<string, string> = {
  "account-deleted": "Your account is deleted. Thanks for being part of LekkerFix.",
};

const steps = [
  { title: "Search", text: "Say what you need, with your suburb and when." },
  { title: "Choose a business", text: "Compare checked local businesses by their prices, photos and reviews, and pick a service." },
  { title: "Agree a time", text: "Choose the day and time of day that suits you. They accept with an estimate, agree the exact time with you, and you pay them directly." },
];

// The same four lines as the website's "Help for your home" list.
const checks: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: IdCard, title: "Approved by a person", text: `Each business is looked at by the ${site.name} team before it appears.` },
  { icon: BadgeCheck, title: "Licences and insurance", text: "Confirmed wherever the work needs them." },
  { icon: UserCheck, title: "Checks you can see", text: "Every profile shows which checks we've confirmed, and nothing we haven't." },
  { icon: Lock, title: "Your details stay private", text: "Your number and address only go to the business you choose." },
];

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

  const prices = typicalPrices(catalog, 6);
  const listed = catalog.businesses.length;

  return (
    <Screen gap={32} {...pull} testID="home">
      <Hero>
        {notice ? <Notice tone="success">{notice}</Notice> : null}
        <AskCard />
      </Hero>
      <AccountChoice />

      {gate ?? (
        <>
          {!catalog.configured ? <NotSetUpNotice /> : null}

          {listed > 0 ? <NewBusinesses catalog={catalog} /> : null}

          <PopularServices catalog={catalog} />

          {prices.length > 1 ? <TypicalPrices rows={prices} /> : null}

          <View style={{ gap: 4 }}>
            <Heading>How it works</Heading>
            <View style={{ borderTopWidth: 1, borderTopColor: colors.line }}>
              {steps.map((s, i) => (
                <View key={s.title} style={{ flexDirection: "row", gap: 14, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.line }}>
                  <View
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                    style={{ width: 40, height: 40, borderRadius: radii.input, backgroundColor: colors.cocoa, alignItems: "center", justifyContent: "center" }}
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
              ))}
            </View>
          </View>

          <View style={{ gap: 12 }} testID="home-checks">
            <Heading>Every business is checked by our team</Heading>
            <View style={{ borderWidth: 1, borderColor: colors.line, borderRadius: radii.card, backgroundColor: colors.white }}>
              {checks.map(({ icon: Icon, title, text }, i) => (
                <View
                  key={title}
                  style={{ flexDirection: "row", alignItems: "flex-start", gap: 12, padding: 16, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}
                >
                  <View style={{ paddingTop: 2 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                    <Icon size={24} color={colors.seal} strokeWidth={2.25} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <Text size="lg" weight="bold">
                      {title}
                    </Text>
                    <Text color="inkSoft">{text}</Text>
                  </View>
                </View>
              ))}
            </View>
          </View>

          {!session ? <Notice tone="sand">Requests you send are saved on this phone. Sign up to see them on any device.</Notice> : null}

          {!session ? <BusinessBand /> : null}
        </>
      )}
    </Screen>
  );
}

// The top of the page edge to edge on navy, like the website's hero, with
// the white search card on it.
function Hero({ children }: { children: ReactNode }) {
  return (
    <View
      style={{
        marginHorizontal: -gutter,
        marginTop: -gutter,
        paddingHorizontal: gutter,
        paddingTop: 24,
        paddingBottom: 28,
        gap: 20,
        backgroundColor: colors.cocoa,
      }}
    >
      <View style={{ gap: 10 }}>
        <Text size="4xl" weight="bold" tracking="tight" color="onDark" accessibilityRole="header">
          Checked local help for your home, with prices up front
        </Text>
        <Text color="onDarkSoft">
          {`Compare plumbers, electricians, cleaners, gardeners and more in ${site.city} by price, photos of their work and what we checked.`}
        </Text>
      </View>
      {children}
      <Text color="onDarkSoft">
        <Text weight="bold" color="onDark">
          Asking is free.
        </Text>
        {" You pay the business directly."}
      </Text>
    </View>
  );
}

// The lowest prices businesses list for popular jobs, like a trade price
// list. Each line opens the businesses for that service.
function TypicalPrices({ rows }: { rows: { service: Service; text: string }[] }) {
  return (
    <View style={{ gap: 4 }} testID="home-prices">
      <Heading>{`Typical prices on ${site.name}`}</Heading>
      <View style={{ borderTopWidth: 1, borderTopColor: colors.line }}>
        {rows.map((row) => (
          <PriceLine key={row.service.slug} {...row} />
        ))}
      </View>
      <Text color="inkSoft" style={{ marginTop: 6 }}>
        You agree the final price with the business you choose.
      </Text>
    </View>
  );
}

function PriceLine({ service, text }: { service: Service; text: string }) {
  const { focused, focusProps } = useFocusRing();
  return (
    <Pressable
      onPress={() => router.push(findHref({ service: service.slug }))}
      {...focusProps}
      accessibilityRole="link"
      accessibilityLabel={`${service.name}, ${text}`}
      accessibilityHint="Shows the businesses for it"
      android_ripple={{ color: colors.pressed }}
      testID={`price-${service.slug}`}
      style={({ pressed }) => [
        {
          minHeight: touchTarget + 8,
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          paddingVertical: 12,
          borderBottomWidth: 1,
          borderBottomColor: colors.line,
          backgroundColor: pressed ? colors.sand : undefined,
        },
        focusOutline(focused),
      ]}
    >
      <Text size="lg" weight="semibold" style={{ flex: 1, minWidth: 0 }}>
        {service.name}
      </Text>
      <Text size="lg" weight="bold" tabular>
        {text}
      </Text>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <ChevronRight size={20} color={colors.inkSoft} strokeWidth={2.5} />
      </View>
    </Pressable>
  );
}

// The newest businesses, as cards to swipe sideways.
function NewBusinesses({ catalog }: { catalog: Catalog }) {
  const { width } = useWindowDimensions();
  const cardWidth = Math.min(340, Math.round((width - gutter * 2) * 0.86));
  const list = catalog.businesses.slice(0, NEW_BUSINESSES);
  return (
    <View style={{ gap: 12 }} testID="home-new">
      <Heading
        action={
          <Button variant="ghost" size="sm" onPress={() => router.push(findHref())} testID="see-all-pros">
            See all
          </Button>
        }
      >
        {`New on ${site.name}`}
      </Heading>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={cardWidth + 16}
        decelerationRate="fast"
        style={{ marginHorizontal: -gutter }}
        // Room for the focus ring around a card.
        contentContainerStyle={{ paddingHorizontal: gutter, paddingVertical: 4, gap: 16 }}
      >
        {list.map((b) => (
          <View key={b.slug} style={{ width: cardWidth }}>
            <ProCard business={b} photoHeight={180} />
          </View>
        ))}
      </ScrollView>
    </View>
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

// The invitation to businesses, last on the page.
function BusinessBand() {
  return (
    <View
      style={{ backgroundColor: colors.sand, borderRadius: radii.card, padding: 20, gap: 12 }}
      testID="home-business-band"
    >
      <Text size="2xl" weight="bold" tracking="tight" accessibilityRole="header">
        Do you offer a home service?
      </Text>
      <Text color="inkSoft">Show your prices and photos, and get requests from people nearby on your phone. Free to join.</Text>
      <Button variant="dark" size="lg" fullWidth onPress={() => router.push(businessHref.signup)} testID="home-business-signup">
        Sign up as a Contractor or Business
      </Button>
    </View>
  );
}
