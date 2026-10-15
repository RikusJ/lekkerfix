// A request as a business sees it, in lists: the website's
// src/app/business/lead-card.tsx.
import { View } from "react-native";
import { router } from "expo-router";
import { CalendarClock, Clock, MapPin, Siren, UserRound, type LucideIcon } from "lucide-react-native";
import { formatDateTime, whenText } from "@shared/jobs";
import { listingPrice, quotePrice, quoteTypeLabels } from "@shared/prices";
import type { Lead, Quote, Service } from "@shared/types";
import { Badge, Card, ServiceIcon, Text, type BadgeTone } from "@/components/ui";
import { businessHref } from "@/lib/routes";
import { colors } from "@/lib/theme";

// How a request stands for this business, as a short badge.
export function leadState(lead: Lead): { label: string; tone: BadgeTone } | null {
  const quote = lead.myQuote;
  if (lead.contact) {
    return lead.status === "done" ? { label: "Done", tone: "neutral" } : { label: "Booked with you", tone: "success" };
  }
  if (lead.status === "cancelled") return { label: "Customer cancelled", tone: "neutral" };
  if (quote?.status === "declined" || lead.status !== "open") {
    return { label: "Customer chose someone else", tone: "neutral" };
  }
  if (quote?.status === "withdrawn") return { label: "You withdrew your quote", tone: "neutral" };
  if (quote?.status === "sent") return { label: "Quote sent", tone: "info" };
  return null;
}

export function kmText(km: number) {
  if (km < 1) return "under 1 km away";
  return `${km < 10 ? km.toFixed(1).replace(/\.0$/, "") : Math.round(km)} km away`;
}

// "R 450, call-out fee". Hourly rates already say "an hour".
export function quoteLine(quote: Quote) {
  const price = quotePrice(quote);
  return quote.priceType === "hourly" ? price : `${price}, ${quoteTypeLabels[quote.priceType].toLowerCase()}`;
}

export function quotesSoFar(count: number) {
  if (count === 0) return "No quotes yet";
  return `${count} ${count === 1 ? "quote" : "quotes"} so far`;
}

export function areaText(lead: Lead) {
  return `${lead.location.label}${lead.km !== undefined ? `, ${kmText(lead.km)}` : ""}`;
}

// Badges sit in rows of other things, centred on the line.
const middle = { alignSelf: "center" } as const;

export function LeadBadges({ lead }: { lead: Lead }) {
  const state = leadState(lead);
  return (
    <>
      {lead.urgency === "emergency" ? (
        <Badge tone="danger" icon={Siren} style={middle}>
          Emergency
        </Badge>
      ) : null}
      {lead.direct ? (
        <Badge tone="brand" icon={UserRound} style={middle}>
          Asked you directly
        </Badge>
      ) : null}
      {state ? (
        <Badge tone={state.tone} style={middle}>
          {state.label}
        </Badge>
      ) : null}
    </>
  );
}

function Line({ icon: Icon, children }: { icon: LucideIcon; children: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 6 }}>
      <View style={{ paddingTop: 2 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Icon size={16} color={colors.inkSoft} />
      </View>
      <Text size="sm" color="inkSoft" style={{ flex: 1 }}>
        {children}
      </Text>
    </View>
  );
}

// One request in a list. The whole card opens it.
export function LeadCard({ lead, service }: { lead: Lead; service?: Service }) {
  return (
    <Card
      onPress={() => router.push(businessHref.lead(lead.id))}
      accessibilityHint="Opens the request"
      testID={`lead-${lead.id}`}
    >
      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 1 }}>
            {service ? <ServiceIcon icon={service.icon} size={16} /> : null}
            <Text size="sm" color="inkSoft" numberOfLines={1} style={{ flexShrink: 1 }}>
              {service?.name ?? "Home service"}
            </Text>
          </View>
          <LeadBadges lead={lead} />
        </View>
        <Text weight="semibold">{lead.title}</Text>
        {lead.listing ? (
          <Text size="sm">
            {lead.direct ? "Booked from your services" : "First booked with another business"}:{" "}
            <Text size="sm" weight="medium">
              {lead.listing.name}
            </Text>
            , {listingPrice(lead.listing)}
          </Text>
        ) : null}
        <View style={{ gap: 4 }}>
          <Line icon={MapPin}>{areaText(lead)}</Line>
          <Line icon={CalendarClock}>{whenText(lead, service?.booking ?? "quote")}</Line>
          <Line icon={Clock}>{`Posted ${formatDateTime(lead.createdAt)}`}</Line>
        </View>
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            justifyContent: "space-between",
            columnGap: 16,
            rowGap: 4,
            borderTopWidth: 1,
            borderTopColor: colors.line,
            paddingTop: 10,
            marginTop: 2,
          }}
        >
          <Text size="sm" color="inkSoft">
            {quotesSoFar(lead.quoteCount)}
          </Text>
          {lead.myQuote ? (
            <Text size="sm">
              Your quote:{" "}
              <Text size="sm" weight="semibold">
                {quoteLine(lead.myQuote)}
              </Text>
            </Text>
          ) : null}
        </View>
      </View>
    </Card>
  );
}

export function LeadList({ leads, services }: { leads: Lead[]; services: Map<string, Service> }) {
  return (
    <View style={{ gap: 12 }}>
      {leads.map((lead) => (
        <LeadCard key={lead.id} lead={lead} service={services.get(lead.service)} />
      ))}
    </View>
  );
}
