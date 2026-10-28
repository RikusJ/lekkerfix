// The businesses a customer can send their request to, like the website's
// src/components/business-choice.tsx: cards with their photos, rating and
// price for this service, sorted how the customer likes. Picking one (or one
// of its prices) calls onChoose. Businesses in `exclude` (slugs) aren't shown.
import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { Check, ChevronDown, ChevronUp, MapPin } from "lucide-react-native";
import { offers, pricesFor, proNoun, withDistance } from "@shared/data";
import { listingPrice } from "@shared/prices";
import type { Business, Listing, Service } from "@shared/types";
import { Avatar, Badge, Button, Chip, RatingLine, Text, VerifiedBadges } from "@/components/ui";
import { useCatalog } from "@/lib/catalog";
import { proHref } from "@/lib/routes";
import { colors, radii, shadows } from "@/lib/theme";
import { PhotoStrip, businessPictures } from "./business-photos";
import { IconLine } from "./parts";
import { formatKm, yearsText } from "./pro-card";

export type ChosenBusiness = { slug: string; listingId?: string };

type Sort = "recommended" | "price" | "distance";
const sorts: { value: Sort; label: string }[] = [
  { value: "recommended", label: "Recommended" },
  { value: "price", label: "Lowest price" },
  { value: "distance", label: "Closest" },
];

type Option = { business: Business; km?: number; covers: boolean; prices: Listing[] };

// The number a business's prices are compared by: its first set, starting
// or hourly price for this service. No set price sorts last.
function priceOf(o: Option) {
  const first = o.prices.find((l) => l.priceType !== "quote" && l.price !== null);
  return first?.price ?? Number.POSITIVE_INFINITY;
}

// Rated businesses first (more reviews count for a little more), then
// those with photos, then the closest.
function score(o: Option) {
  const r = o.business.rating;
  const rated = r ? r.average + Math.min(r.count, 20) / 40 : 0;
  return rated + (businessPictures(o.business).length ? 0.5 : 0);
}

function sortOptions(list: Option[], sort: Sort) {
  const km = (o: Option) => o.km ?? Number.POSITIVE_INFINITY;
  return [...list].sort((a, b) => {
    if (sort === "price") return priceOf(a) - priceOf(b) || km(a) - km(b);
    if (sort === "distance") return km(a) - km(b) || score(b) - score(a);
    return score(b) - score(a) || km(a) - km(b);
  });
}

export function BusinessChoice({
  service,
  point,
  chosen,
  exclude = [],
  onChoose,
  chooseLabel = "Choose",
}: {
  service: Service;
  point?: { lat: number; lng: number };
  chosen?: ChosenBusiness;
  exclude?: string[];
  onChoose: (choice: ChosenBusiness) => void;
  chooseLabel?: string;
}) {
  const catalog = useCatalog();
  const [sort, setSort] = useState<Sort>("recommended");
  const plural = proNoun(service, true);

  const all: Option[] = withDistance(
    catalog.businesses.filter((b) => offers(b, service.slug) && !exclude.includes(b.slug)),
    point,
  ).map((o) => ({ ...o, prices: pricesFor(catalog, o.business, service.slug) }));
  const near = all.filter((o) => o.covers);
  // Nobody travels this far yet: show everyone, so there is still a choice.
  const list = sortOptions(near.length ? near : all, sort);

  if (!list.length) {
    return (
      <View
        testID="business-choice-empty"
        style={{ borderRadius: radii.card, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, padding: 16, gap: 4 }}
      >
        <Text size="lg" weight="bold">
          No {plural} on LekkerFix yet
        </Text>
        <Text color="inkSoft">We&apos;re adding new {plural} every week. Please try another service, or come back soon.</Text>
      </View>
    );
  }

  return (
    <View style={{ gap: 16 }} testID="business-choice">
      <View accessibilityRole="radiogroup" accessibilityLabel="Sort by" style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {sorts.map((s) => (
          <Chip key={s.value} selected={sort === s.value} onPress={() => setSort(s.value)}>
            {s.label}
          </Chip>
        ))}
      </View>
      {!near.length && point ? (
        <Text color="inkSoft">None of our {plural} usually travel to you yet. These are the closest; ask if they can come.</Text>
      ) : null}
      {list.map((o) => (
        <ChoiceCard
          key={o.business.id}
          option={o}
          chosen={chosen?.slug === o.business.slug ? chosen : undefined}
          onChoose={onChoose}
          chooseLabel={chooseLabel}
        />
      ))}
    </View>
  );
}

function ChoiceCard({
  option,
  chosen,
  onChoose,
  chooseLabel,
}: {
  option: Option;
  chosen?: ChosenBusiness;
  onChoose: (choice: ChosenBusiness) => void;
  chooseLabel: string;
}) {
  const { business, km, prices } = option;
  const [open, setOpen] = useState(false);
  const picked = Boolean(chosen);
  const pickedListing = prices.find((l) => l.id === chosen?.listingId);
  const shown = pickedListing ?? prices[0];
  const hasPhotos = businessPictures(business).length > 0;

  return (
    <View
      testID={`business-option-${business.slug}`}
      style={[
        {
          borderRadius: radii.card,
          borderWidth: 2,
          borderColor: picked ? colors.brand600 : colors.line,
          backgroundColor: colors.white,
          overflow: "hidden",
        },
        picked ? shadows.panel : shadows.card,
      ]}
    >
      <PhotoStrip business={business} />
      <View style={{ padding: 16, gap: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
          <View style={{ marginTop: hasPhotos ? -40 : 0 }}>
            <Avatar name={business.name} color={business.color} logo={business.logo} size={64} ring={hasPhotos} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text size="xl" weight="bold">
              {business.name}
            </Text>
            <Text color="inkSoft">{business.contactName}</Text>
          </View>
          {picked ? (
            <Badge tone="brand" icon={Check}>
              Chosen
            </Badge>
          ) : null}
        </View>
        <View style={{ gap: 6 }}>
          <RatingLine rating={business.rating} />
          <IconLine icon={MapPin}>{km !== undefined ? `${formatKm(km)} away` : business.base}</IconLine>
          {business.emergency ? <Badge tone="emergency">Emergency call-outs</Badge> : null}
        </View>
        <VerifiedBadges business={business} compact />

        <View style={{ borderRadius: radii.input, backgroundColor: colors.brand50, padding: 16, gap: 12 }}>
          <View>
            <Text color="inkSoft">{shown ? shown.name : "Their price"}</Text>
            <Text size="2xl" weight="bold" tabular testID="business-option-price">
              {shown ? listingPrice(shown) : "Price agreed with you"}
            </Text>
            {shown?.duration ? <Text color="inkSoft">{shown.duration}</Text> : null}
          </View>
          <Button
            size="lg"
            variant={picked ? "secondary" : "primary"}
            icon={picked ? Check : undefined}
            onPress={() => onChoose({ slug: business.slug, listingId: pickedListing?.id })}
            accessibilityLabel={`${chooseLabel} ${business.name}`}
            fullWidth
            testID="business-option-choose"
          >
            {picked ? "Chosen" : chooseLabel}
          </Button>
        </View>

        <Button
          variant="ghost"
          size="sm"
          icon={open ? ChevronUp : ChevronDown}
          iconPosition="end"
          onPress={() => setOpen(!open)}
          accessibilityHint={open ? "Hides their details" : "Shows their details and prices"}
          style={{ alignSelf: "flex-start", marginLeft: -12 }}
        >
          More about them
        </Button>
        {open ? (
          <View style={{ gap: 12 }}>
            {business.bio ? <Text color="inkSoft">{business.bio}</Text> : null}
            {business.yearsExperience ? <Text color="inkSoft">{yearsText(business.yearsExperience)}</Text> : null}
            {prices.length > 1 ? (
              <View style={{ gap: 6 }}>
                <Text weight="bold">Their prices</Text>
                <View style={{ borderRadius: radii.input, borderWidth: 1, borderColor: colors.line }}>
                  {prices.map((l, i) => {
                    const on = chosen?.listingId === l.id;
                    return (
                      <View
                        key={l.id}
                        style={{ padding: 12, gap: 6, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}
                      >
                        <View style={{ flexDirection: "row", gap: 12, justifyContent: "space-between" }}>
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <Text weight="semibold">{l.name}</Text>
                            {l.duration ? <Text color="inkSoft">{l.duration}</Text> : null}
                          </View>
                          <Text weight="bold" tabular>
                            {listingPrice(l)}
                          </Text>
                        </View>
                        <Button
                          variant={on ? "secondary" : "ghost"}
                          size="sm"
                          icon={on ? Check : undefined}
                          onPress={() => onChoose({ slug: business.slug, listingId: l.id })}
                          accessibilityLabel={`${on ? "Chosen" : "Choose this"}: ${l.name}`}
                          style={{ alignSelf: "flex-start", marginLeft: on ? 0 : -12 }}
                        >
                          {on ? "Chosen" : "Choose this"}
                        </Button>
                      </View>
                    );
                  })}
                </View>
              </View>
            ) : null}
            <Button
              variant="ghost"
              size="sm"
              onPress={() => router.push(proHref(business.slug))}
              style={{ alignSelf: "flex-start", marginLeft: -12 }}
            >
              See their full profile and reviews
            </Button>
          </View>
        ) : null}
      </View>
    </View>
  );
}
