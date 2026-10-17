// The home screen, like the website's home page: search, popular
// services, every service by group, services to book at a set price and
// the newest businesses.
import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import {
  ArrowRight,
  BadgeCheck,
  Camera,
  FileText,
  Handshake,
  IdCard,
  ListChecks,
  Lock,
  Siren,
  UserCheck,
  type LucideIcon,
} from "lucide-react-native";
import { site } from "@shared/config";
import { businessesFor, businessOf, getService, groups, servicesInGroup } from "@shared/data";
import { listingPrice } from "@shared/prices";
import type { Business, Catalog, Listing, LocationValue, Service } from "@shared/types";
import { ProCard } from "@/components/customer/pro-card";
import { NotSetUpNotice, SectionHeading, TextLink, useCatalogGate, usePullToRefresh } from "@/components/customer/parts";
import { SearchBar, locationToSend } from "@/components/customer/search-bar";
import { Avatar, Button, Notice, Screen, ServiceIcon, Text, type ServiceSearchValue } from "@/components/ui";
import { useCatalog, useCatalogState } from "@/lib/catalog";
import { businessHref, findHref, param, proHref, requestHref } from "@/lib/routes";
import { colors, radii } from "@/lib/theme";

const popularSearches = ["domestic-workers", "plumbing", "electrical", "nannies-carers", "garden-services", "building-renovations"];

// One-time messages for links like "/?notice=account-deleted".
const notices: Record<string, string> = {
  "account-deleted": "Your account is deleted. Thanks for being part of LekkerFix.",
};

const steps: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Camera, title: "Tell us what you need", text: "Search for anything, from a leaking tap to a weekly maid. Add photos and your area. Two minutes, tops." },
  { icon: FileText, title: "Book or get quotes", text: "Book a pro's listed service at their price, or send your job to local pros and they quote." },
  { icon: ListChecks, title: "Pick your pro", text: "Compare prices, see which checks we've confirmed, and accept the quote you like." },
  { icon: Handshake, title: "Get it done", text: "Your pro gets your number and address, and you pay them directly once the work is done." },
];

const trust: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: IdCard, title: "Approved by a person", text: "Each business is looked at by the LekkerFix team before it appears on the site." },
  { icon: BadgeCheck, title: "Licences and insurance", text: "Trade registrations and liability cover are confirmed wherever the work needs them." },
  { icon: UserCheck, title: "Checks you can see", text: "Every profile shows exactly which checks we've confirmed, and nothing we haven't." },
  { icon: Lock, title: "Your details stay private", text: "Your number and address only go to the pro whose quote you accept." },
];

// Two tiles to a row.
function pairs<T>(list: T[]) {
  const rows: T[][] = [];
  for (let i = 0; i < list.length; i += 2) rows.push(list.slice(i, i + 2));
  return rows;
}

// Listings people can book at a set price, one or two per business so a
// single business doesn't fill the section.
function bookableListings(catalog: Catalog) {
  const perBusiness = new Map<string, number>();
  return catalog.listings
    .filter((l) => l.priceType !== "quote")
    .filter((l) => {
      const n = perBusiness.get(l.businessId) ?? 0;
      perBusiness.set(l.businessId, n + 1);
      return n < 2;
    })
    .slice(0, 8);
}

export default function HomeScreen() {
  const catalog = useCatalog();
  const { refresh } = useCatalogState();
  const pull = usePullToRefresh(refresh);
  const gate = useCatalogGate();
  const params = useLocalSearchParams();
  const [notice, setNotice] = useState<string | null>(null);

  // Show a one-time notice, then drop it from the params.
  const noticeKey = param(params.notice);
  useEffect(() => {
    if (!noticeKey) return;
    if (Object.hasOwn(notices, noticeKey)) setNotice(notices[noticeKey]);
    router.setParams({ notice: undefined });
  }, [noticeKey]);

  const { services, businesses } = catalog;
  const bookable = bookableListings(catalog);

  return (
    <Screen padded={false} gap={0} {...pull} testID="home">
      <Hero catalog={catalog} notice={notice} />

      {gate ?? (
        <View style={{ paddingHorizontal: 16, paddingTop: 32, gap: 40 }}>
          <View style={{ gap: 20 }}>
            <SectionHeading
              title="Everything for your home"
              subtitle={services.length ? `From a burst pipe to a weekly clean: ${services.length} kinds of service in ${site.city}.` : undefined}
            />
            {!catalog.configured ? <NotSetUpNotice /> : null}
            <DomesticWorkers catalog={catalog} />
            {groups.map((g) => {
              const list = servicesInGroup(catalog, g.slug);
              if (!list.length) return null;
              return (
                <View key={g.slug} style={{ gap: 10 }}>
                  <View style={{ marginBottom: 2 }}>
                    <Text size="lg" weight="semibold" accessibilityRole="header">
                      {g.name}
                    </Text>
                    <Text size="sm" color="inkSoft">
                      {g.blurb}
                    </Text>
                  </View>
                  {pairs(list).map((row) => (
                    <View key={row[0].slug} style={{ flexDirection: "row", gap: 10 }}>
                      {row.map((s) => (
                        <ServiceTile key={s.slug} service={s} listed={businessesFor(catalog, s.slug).length} />
                      ))}
                      {row.length === 1 ? <View style={{ flex: 1 }} /> : null}
                    </View>
                  ))}
                </View>
              );
            })}
          </View>

          <View style={{ gap: 16 }}>
            <SectionHeading title="How it works" subtitle="From a burst pipe to a spotless house, without phoning around." />
            {steps.map(({ icon: Icon, title, text }, i) => (
              <View key={title} style={{ flexDirection: "row", gap: 14, borderRadius: radii["2xl"], backgroundColor: colors.canvas, padding: 16 }}>
                <View style={{ width: 40, height: 40, borderRadius: radii.xl, backgroundColor: colors.white, alignItems: "center", justifyContent: "center" }}>
                  <Icon size={20} color={colors.brand600} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text weight="semibold">
                    {i + 1}. {title}
                  </Text>
                  <Text size="sm" color="inkSoft">
                    {text}
                  </Text>
                </View>
              </View>
            ))}
          </View>

          {bookable.length > 0 ? (
            <View style={{ gap: 12 }}>
              <SectionHeading
                title="Book at a set price"
                subtitle="No quote needed. Pick a time and the pro confirms."
                action={<TextLink icon={ArrowRight} onPress={() => router.push(requestHref())}>Something else? Get a quote</TextLink>}
              />
              {bookable.map((listing) => (
                <BookableRow key={listing.id} catalog={catalog} listing={listing} />
              ))}
            </View>
          ) : null}

          <TrustPanel />

          <View style={{ gap: 12 }}>
            <SectionHeading
              title={`New on ${site.name}`}
              subtitle={`Local businesses that recently joined in ${site.city}.`}
              action={
                businesses.length > 0 ? (
                  <TextLink icon={ArrowRight} onPress={() => router.push(findHref())} testID="see-all-pros">
                    See all pros
                  </TextLink>
                ) : undefined
              }
            />
            {businesses.length > 0 ? (
              businesses.slice(0, 3).map((b) => <ProCard key={b.slug} business={b} />)
            ) : (
              <View style={{ gap: 4, alignItems: "center", borderRadius: radii["2xl"], borderWidth: 1, borderStyle: "dashed", borderColor: colors.line, padding: 24 }}>
                <Text weight="semibold" align="center">
                  The first businesses are joining now.
                </Text>
                <Text size="sm" color="inkSoft" align="center">
                  Post your job anyway: it goes to every pro who covers your area as they join.
                </Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 12, marginTop: 16 }}>
                  <Button size="sm" onPress={() => router.push(requestHref())} testID="post-a-job">
                    Post a job
                  </Button>
                  <Button size="sm" variant="secondary" onPress={() => router.push(businessHref.signup)}>
                    List your business
                  </Button>
                </View>
              </View>
            )}
          </View>

          <View style={{ gap: 8, borderRadius: radii["3xl"], backgroundColor: colors.brand500, padding: 24 }}>
            <Text size="2xl" weight="semibold" tracking="tight" style={{ color: colors.white }} accessibilityRole="header">
              Do you offer a home service?
            </Text>
            <Text style={{ color: "rgba(255, 255, 255, 0.85)" }}>
              Tradespeople, cleaners, domestic workers, gardeners and more: list your services and prices, get requests from customers nearby and send quotes from your phone. Free to join.
            </Text>
            <Pressable
              onPress={() => router.push(businessHref.signup)}
              accessibilityRole="button"
              style={({ pressed }) => ({
                marginTop: 12,
                alignSelf: "flex-start",
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                minHeight: 48,
                paddingHorizontal: 24,
                borderRadius: radii.full,
                backgroundColor: pressed ? colors.brand50 : colors.white,
              })}
            >
              <Text weight="semibold" color="brand700">
                List your business
              </Text>
              <ArrowRight size={16} color={colors.brand700} />
            </Pressable>
          </View>
        </View>
      )}
    </Screen>
  );
}

function Hero({ catalog, notice }: { catalog: Catalog; notice: string | null }) {
  const [what, setWhat] = useState<ServiceSearchValue>({ q: "" });
  const [where, setWhere] = useState<LocationValue>({ label: "" });
  const listed = catalog.businesses.length;
  const popular = popularSearches.map((slug) => getService(catalog, slug)).filter((s): s is Service => s !== undefined);

  function go(value: ServiceSearchValue = what) {
    const location = locationToSend(where);
    if (value.listing) {
      router.push(requestHref({ service: value.service, listing: value.listing, pro: value.pro, location }));
      return;
    }
    if (value.pro) {
      router.push(proHref(value.pro));
      return;
    }
    router.push(findHref({ q: value.q, service: value.service, location }, catalog));
  }

  function changeWhat(value: ServiceSearchValue) {
    setWhat(value);
    // Picking a pro opens their profile.
    if (value.pro && !value.listing) go(value);
  }

  return (
    <View style={{ backgroundColor: colors.brand50, paddingHorizontal: 16, paddingTop: 20, paddingBottom: 28, gap: 16 }}>
      {notice ? <Notice tone="success">{notice}</Notice> : null}
      <View
        style={{
          alignSelf: "flex-start",
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          paddingHorizontal: 12,
          paddingVertical: 4,
          borderRadius: radii.full,
          borderWidth: 1,
          borderColor: colors.line,
          backgroundColor: colors.white,
        }}
      >
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: "#00bc7d" }} />
        <Text size="sm" weight="medium" color="inkSoft">
          {listed > 0 ? `${listed} checked ${listed === 1 ? "business" : "businesses"} in ${site.city}` : `Now open in ${site.city}`}
        </Text>
      </View>
      <View style={{ gap: 10 }}>
        <Text size="3xl" weight="semibold" tracking="tight" accessibilityRole="header">
          Everything your home needs,{" "}
          <Text size="3xl" weight="semibold" tracking="tight" color="brand600">
            sorted.
          </Text>
        </Text>
        <Text color="inkSoft">
          Find checked local pros, from plumbers and electricians to domestic workers, cleaners and gardeners. Book a service at its listed price, or get quotes for anything else.
        </Text>
      </View>

      <SearchBar what={what} where={where} onWhatChange={changeWhat} onWhereChange={setWhere} onSearch={go} testID="home-search" />

      {popular.length > 0 ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
          <Text size="sm" color="inkSoft">
            Popular:
          </Text>
          {popular.map((s) => (
            <Pressable
              key={s.slug}
              onPress={() => router.push(findHref({ service: s.slug }))}
              accessibilityRole="link"
              style={({ pressed }) => ({
                minHeight: 36,
                justifyContent: "center",
                paddingHorizontal: 12,
                borderRadius: radii.full,
                borderWidth: 1,
                borderColor: pressed ? colors.brand500 : colors.line,
                backgroundColor: colors.white,
              })}
            >
              <Text size="sm" weight="medium">
                {s.name}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      <Button variant="danger" icon={Siren} onPress={() => router.push(requestHref({ urgency: "emergency" }))} testID="emergency">
        Emergency? Ask for someone now
      </Button>
    </View>
  );
}

// Domestic workers get their own spot near the top: it is one of the most
// asked-for services and easy to miss in the list.
function DomesticWorkers({ catalog }: { catalog: Catalog }) {
  const service = getService(catalog, "domestic-workers");
  if (!service) return null;
  const helpers = businessesFor(catalog, service.slug).slice(0, 3);

  return (
    <View style={{ gap: 16, borderRadius: radii["3xl"], borderWidth: 1, borderColor: colors.brand100, backgroundColor: colors.brand50, padding: 20 }}>
      <View style={{ gap: 6 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <ServiceIcon icon={service.icon} size={16} color={colors.brand700} />
          <Text size="sm" weight="semibold" color="brand700">
            Domestic workers and maids
          </Text>
        </View>
        <Text size="xl" weight="semibold" tracking="tight" accessibilityRole="header">
          A trusted helper for your home
        </Text>
        <Text color="inkSoft">
          Domestic workers for cleaning, laundry and ironing. Keep the same person every week, or book a once-off clean.
        </Text>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <Button size="sm" icon={ArrowRight} onPress={() => router.push(findHref({ service: service.slug }))}>
          Find a domestic worker
        </Button>
        <Button size="sm" variant="secondary" onPress={() => router.push(requestHref({ service: service.slug }))}>
          Ask for a visit
        </Button>
      </View>
      {helpers.length > 0 ? (
        <View style={{ gap: 8 }}>
          {helpers.map((b) => (
            <HelperRow key={b.slug} business={b} />
          ))}
        </View>
      ) : (
        <View style={{ gap: 4, borderRadius: radii["2xl"], borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, padding: 16 }}>
          <Text weight="semibold">Are you a domestic worker?</Text>
          <Text size="sm" color="inkSoft">
            List your services and rates on {site.name} and get asked for visits by families near you.
          </Text>
          <TextLink icon={ArrowRight} onPress={() => router.push(businessHref.signup)}>
            List your services
          </TextLink>
        </View>
      )}
    </View>
  );
}

function HelperRow({ business }: { business: Business }) {
  return (
    <Pressable
      onPress={() => router.push(proHref(business.slug))}
      accessibilityRole="button"
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        padding: 12,
        borderRadius: radii["2xl"],
        borderWidth: 1,
        borderColor: pressed ? "rgba(18, 24, 38, 0.25)" : colors.line,
        backgroundColor: colors.white,
      })}
    >
      <Avatar name={business.name} color={business.color} size={40} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text size="sm" weight="semibold" numberOfLines={1}>
          {business.name}
        </Text>
        <Text size="xs" color="inkSoft" numberOfLines={1}>
          {business.base}
          {business.yearsExperience ? ` · ${business.yearsExperience} years experience` : ""}
        </Text>
      </View>
      <ArrowRight size={16} color={colors.inkSoft} />
    </Pressable>
  );
}

// Compact on a phone: the icon, the name and how many pros are listed.
function ServiceTile({ service, listed }: { service: Service; listed: number }) {
  const count = listed ? `${listed} ${listed === 1 ? "pro" : "pros"} listed` : "Get quotes";
  return (
    <Pressable
      onPress={() => router.push(findHref({ service: service.slug }))}
      accessibilityRole="button"
      accessibilityLabel={`${service.name}. ${service.blurb}. ${count}`}
      testID={`service-${service.slug}`}
      style={({ pressed }) => ({
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        padding: 12,
        borderRadius: radii["2xl"],
        borderWidth: 1,
        borderColor: pressed ? colors.brand500 : colors.line,
        backgroundColor: pressed ? colors.brand50 : colors.white,
      })}
    >
      <View style={{ width: 36, height: 36, borderRadius: radii.xl, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" }}>
        <ServiceIcon icon={service.icon} size={18} color={colors.brand600} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text size="sm" weight="semibold" style={{ lineHeight: 18 }}>
          {service.name}
        </Text>
        <Text size="xs" color={listed ? "ink" : "inkSoft"}>
          {count}
        </Text>
      </View>
    </Pressable>
  );
}

function BookableRow({ catalog, listing }: { catalog: Catalog; listing: Listing }) {
  const service = getService(catalog, listing.service);
  const business = businessOf(catalog, listing);
  if (!service || !business) return null;
  return (
    <Pressable
      onPress={() => router.push(requestHref({ service: service.slug, listing: listing.id, pro: business.slug }))}
      accessibilityRole="button"
      accessibilityLabel={`Book ${listing.name} with ${business.name}, ${listingPrice(listing)}`}
      testID={`book-${listing.id}`}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
        padding: 14,
        borderRadius: radii["2xl"],
        borderWidth: 1,
        borderColor: pressed ? "rgba(18, 24, 38, 0.25)" : colors.line,
        backgroundColor: pressed ? colors.canvas : colors.white,
      })}
    >
      <View style={{ width: 44, height: 44, borderRadius: radii.xl, backgroundColor: colors.canvas, alignItems: "center", justifyContent: "center" }}>
        <ServiceIcon icon={service.icon} size={20} color={colors.ink} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text weight="medium">{listing.name}</Text>
        <Text size="sm" color="inkSoft" numberOfLines={1}>
          {business.name}
          {listing.duration ? ` · ${listing.duration}` : ""}
        </Text>
      </View>
      <View style={{ alignItems: "flex-end" }}>
        <Text weight="semibold">{listingPrice(listing)}</Text>
        <Text size="xs" color="brand600">
          Book
        </Text>
      </View>
    </Pressable>
  );
}

function TrustPanel() {
  return (
    <View style={{ gap: 20, borderRadius: radii["3xl"], backgroundColor: colors.ink, padding: 24 }}>
      <View style={{ gap: 8 }}>
        <Text size="sm" weight="semibold" color="brand500" style={{ textTransform: "uppercase", letterSpacing: 1 }}>
          Trust comes first
        </Text>
        <Text size="2xl" weight="semibold" tracking="tight" style={{ color: colors.white }} accessibilityRole="header">
          Only checked businesses get through your door.
        </Text>
        <Text style={{ color: "rgba(255, 255, 255, 0.7)" }}>
          You are letting someone into your home, sometimes every week. Every business on {site.name}, from electricians to domestic workers, is reviewed by our team before it can take a job.
        </Text>
      </View>
      {trust.map(({ icon: Icon, title, text }) => (
        <View key={title} style={{ flexDirection: "row", gap: 12 }}>
          <Icon size={22} color={colors.brand500} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text weight="semibold" style={{ color: colors.white }}>
              {title}
            </Text>
            <Text size="sm" style={{ color: "rgba(255, 255, 255, 0.65)" }}>
              {text}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}
