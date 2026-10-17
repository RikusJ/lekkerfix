// A business's profile, like the website's /pros/[slug]: who they are,
// the checks we've confirmed, their services and prices, and where they
// work. Book a listed service, or ask them for a quote.
import { View } from "react-native";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { Briefcase, CalendarCheck, Languages, MapPin, Route, SearchX, Siren, type LucideIcon } from "lucide-react-native";
import { getBusiness, getService, listingsOf } from "@shared/data";
import { placesWithin } from "@shared/places";
import { businessPrice, listingPrice } from "@shared/prices";
import type { Business, Service } from "@shared/types";
import { sinceText } from "@/components/customer/pro-card";
import { IconLine, useCatalogGate, usePullToRefresh } from "@/components/customer/parts";
import { Avatar, Badge, Button, EmptyState, Heading, Screen, ServiceIcon, Text, VerifiedBadges } from "@/components/ui";
import { useCatalog, useCatalogState } from "@/lib/catalog";
import { findHref, param, requestHref } from "@/lib/routes";
import { colors, radii } from "@/lib/theme";

const MAX_AREAS = 12;

function firstName(name: string) {
  return name.trim().split(/\s+/)[0] ?? name;
}

function ctaLabel(business: Business, service: Service) {
  return service.booking === "visit" ? `Book ${firstName(business.contactName)}` : "Request a quote";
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
      <Screen background="canvas" {...pull}>
        <Stack.Screen options={{ title: "Pro not found" }} />
        <EmptyState
          icon={SearchX}
          title="We couldn't find this pro"
          message="They may no longer be listed on LekkerFix. Find another pro, or ask for quotes from everyone nearby."
          action={<Button onPress={() => router.replace(findHref())}>Find a pro</Button>}
        />
      </Screen>
    );
  }

  const offered = business.services.map((s) => getService(catalog, s)).filter((s): s is Service => Boolean(s));
  const listings = listingsOf(catalog, business);
  const { lat, lng } = business;
  const nearby = lat !== null && lng !== null ? placesWithin({ lat, lng }, business.radiusKm).filter((p) => p.name !== business.base) : [];
  const areas = nearby.slice(0, MAX_AREAS);
  const price = businessPrice(business);
  const first = firstName(business.contactName);

  const footer = (
    <>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text size="lg" weight="semibold">
            {price.amount}
          </Text>
          {price.note ? (
            <Text size="xs" color="inkSoft" numberOfLines={1}>
              {price.note}
            </Text>
          ) : null}
        </View>
        <Button variant="brand" onPress={() => router.push(requestHref({ service: service.slug, pro: business.slug }))} testID="pro-cta">
          {ctaLabel(business, service)}
        </Button>
      </View>
      {business.emergency ? (
        <Button
          variant="secondary"
          icon={Siren}
          fullWidth
          size="sm"
          onPress={() => router.push(requestHref({ service: service.slug, pro: business.slug, urgency: "emergency" }))}
          testID="pro-emergency"
          style={{ borderColor: colors.red200 }}
        >
          Emergency call-out
        </Button>
      ) : null}
    </>
  );

  return (
    <Screen footer={footer} gap={28} {...pull} testID="pro">
      <Stack.Screen options={{ title: business.name }} />

      <View style={{ gap: 16 }}>
        <Avatar name={business.name} color={business.color} size={80} />
        <View style={{ gap: 6 }}>
          <Text size="sm" weight="medium" color="brand600">
            {service.pro}
          </Text>
          <Text size="3xl" weight="semibold" tracking="tight" accessibilityRole="header">
            {business.name}
          </Text>
          <Text color="inkSoft">
            {business.contactName} · based in {business.base}
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 2 }}>
            <Badge>New on LekkerFix</Badge>
            {business.emergency ? (
              <Badge tone="danger" icon={Siren}>
                Emergency call-outs
              </Badge>
            ) : null}
          </View>
        </View>
      </View>

      <View style={{ gap: 14 }}>
        <View accessibilityLabel="Services" style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {offered.map((s, i) => (
            <View
              key={s.slug}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderRadius: radii.full,
                borderWidth: i === 0 ? 1 : 0,
                borderColor: colors.brand200,
                backgroundColor: i === 0 ? colors.brand50 : colors.canvas,
              }}
            >
              <ServiceIcon icon={s.icon} size={16} color={i === 0 ? colors.brand700 : colors.ink} />
              <Text size="sm" weight="medium" style={{ color: i === 0 ? colors.brand700 : colors.ink }}>
                {s.name}
              </Text>
            </View>
          ))}
        </View>
        {business.languages.length > 0 ? <IconLine icon={Languages}>Speaks {business.languages.join(", ")}</IconLine> : null}
        <VerifiedBadges business={business} />
      </View>

      <View style={{ flexDirection: "row", gap: 8 }}>
        <Stat icon={CalendarCheck} label="On LekkerFix since" value={sinceText(business.joined)} />
        {business.yearsExperience ? (
          <Stat icon={Briefcase} label="Experience" value={`${business.yearsExperience} ${business.yearsExperience === 1 ? "year" : "years"}`} />
        ) : null}
        <Stat icon={Route} label="Travel radius" value={`${business.radiusKm} km`} />
      </View>

      {business.bio ? (
        <View style={{ gap: 6 }}>
          <Heading size="xl">About</Heading>
          <Text color="inkSoft">{business.bio}</Text>
        </View>
      ) : null}

      <View style={{ gap: 8 }}>
        <Heading size="xl">Services and prices</Heading>
        {listings.length ? (
          <>
            <Text size="sm" color="inkSoft">
              Book one of these, or ask for a quote for anything else.
            </Text>
            <View style={{ marginTop: 6, borderRadius: radii["2xl"], borderWidth: 1, borderColor: colors.line }}>
              {listings.map((l, i) => {
                const listingService = getService(catalog, l.service);
                const details = [offered.length > 1 ? listingService?.name : undefined, l.duration].filter(Boolean);
                return (
                  <View key={l.id} style={{ gap: 10, padding: 16, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }} testID={`listing-${l.id}`}>
                    <View style={{ gap: 2 }}>
                      <Text weight="medium">{l.name}</Text>
                      {details.length > 0 ? (
                        <Text size="sm" color="inkSoft">
                          {details.join(" · ")}
                        </Text>
                      ) : null}
                      {l.description ? (
                        <Text size="sm" color="inkSoft" style={{ marginTop: 2 }}>
                          {l.description}
                        </Text>
                      ) : null}
                    </View>
                    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
                      <Text weight="semibold">{listingPrice(l)}</Text>
                      <Button
                        size="sm"
                        onPress={() => router.push(requestHref({ service: l.service, listing: l.id, pro: business.slug }))}
                        accessibilityLabel={`${l.priceType === "quote" ? "Ask for a quote for" : "Book"} ${l.name}`}
                        testID={`listing-${l.id}-book`}
                      >
                        {l.priceType === "quote" ? "Ask for a quote" : "Book"}
                      </Button>
                    </View>
                  </View>
                );
              })}
            </View>
          </>
        ) : (
          <View style={{ borderRadius: radii["2xl"], backgroundColor: colors.canvas, padding: 16 }}>
            <Text size="sm" color="inkSoft">
              {business.name} hasn&apos;t listed prices yet. Ask for a quote and they&apos;ll send you one.
            </Text>
          </View>
        )}
      </View>

      <View style={{ gap: 8 }}>
        <Heading size="xl">Areas covered</Heading>
        <Text size="sm" color="inkSoft">
          Travels up to {business.radiusKm} km from {business.base}
          {areas.length > 0 ? ", including:" : "."}
        </Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radii.full, backgroundColor: colors.brand50 }}>
            <MapPin size={14} color={colors.brand700} />
            <Text size="sm" weight="medium" color="brand700">
              {business.base}
            </Text>
          </View>
          {areas.map((p) => (
            <View key={p.name} style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: radii.full, backgroundColor: colors.canvas }}>
              <Text size="sm">{p.name}</Text>
            </View>
          ))}
          {nearby.length > areas.length ? (
            <Text size="sm" color="inkSoft" style={{ paddingVertical: 6, paddingHorizontal: 4 }}>
              and {nearby.length - areas.length} more
            </Text>
          ) : null}
        </View>
      </View>

      <Text size="xs" color="inkSoft" align="center">
        Asking is free. You agree on the price before any work starts, and pay {first} directly.
      </Text>
    </Screen>
  );
}

function Stat({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <View style={{ flex: 1, minWidth: 0, gap: 6, borderRadius: radii["2xl"], backgroundColor: colors.canvas, padding: 12 }}>
      <Icon size={20} color={colors.inkSoft} />
      <Text size="base" weight="semibold">
        {value}
      </Text>
      <Text size="xs" color="inkSoft">
        {label}
      </Text>
    </View>
  );
}
