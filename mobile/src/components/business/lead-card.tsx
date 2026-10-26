// A request as a business sees it, in lists: the website's
// src/app/business/lead-card.tsx.
import { View } from "react-native";
import { router } from "expo-router";
import { CalendarCheck, CalendarClock, Clock, MapPin, Undo2, UserRound, UserX, type LucideIcon } from "lucide-react-native";
import { appointmentText } from "@shared/appointments";
import { formatDateTime, whenText } from "@shared/jobs";
import { listingPrice, quotePrice, quoteTypeLabels } from "@shared/prices";
import type { Lead, Quote, Service } from "@shared/types";
import { Badge, Card, ServiceIcon, Text, type BadgeTone } from "@/components/ui";
import { businessHref } from "@/lib/routes";
import { colors } from "@/lib/theme";

// How a request stands for this business, as a badge with an icon and
// words. An open request without a quote from them is waiting for one.
export function leadState(lead: Lead): { label: string; tone: BadgeTone; icon?: LucideIcon } {
  const quote = lead.myQuote;
  if (lead.contact) {
    return lead.status === "done" ? { label: "Done", tone: "done" } : { label: "Booked with you", tone: "booked" };
  }
  if (lead.status === "cancelled") {
    return { label: lead.cancelledBy === "business" ? "You cancelled" : "Customer cancelled", tone: "cancelled" };
  }
  if (quote?.status === "declined" || lead.status !== "open") {
    return { label: "Customer chose someone else", tone: "cancelled", icon: UserX };
  }
  if (quote?.status === "withdrawn") return { label: "You withdrew your quote", tone: "cancelled", icon: Undo2 };
  if (quote?.status === "sent") return { label: "Quote sent", tone: "quotes" };
  return { label: "Waiting for your quote", tone: "waiting" };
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

// Emergency, asked for directly, and where the request stands.
export function LeadBadges({ lead }: { lead: Lead }) {
  const state = leadState(lead);
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {lead.urgency === "emergency" ? <Badge tone="emergency">Emergency</Badge> : null}
      {lead.direct ? (
        <Badge tone="brand" icon={UserRound}>
          Asked you directly
        </Badge>
      ) : null}
      <Badge tone={state.tone} icon={state.icon}>
        {state.label}
      </Badge>
    </View>
  );
}

// A line with an icon, such as where the job is.
export function IconLine({ icon: Icon, children }: { icon: LucideIcon; children: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
      <View style={{ paddingTop: 3 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Icon size={20} color={colors.inkSoft} />
      </View>
      <Text color="inkSoft" style={{ flex: 1 }}>
        {children}
      </Text>
    </View>
  );
}

// One request in a list. The whole card opens it.
export function LeadCard({ lead, service }: { lead: Lead; service?: Service }) {
  const serviceName = service?.name ?? "Home service";
  const startsAt = lead.appointment?.startsAt;
  const when = startsAt
    ? `${appointmentText(startsAt, lead.appointment?.hours)}${lead.appointment?.move ? " (new time asked)" : ""}`
    : whenText(lead, service?.booking ?? "quote");
  const label = [
    lead.title,
    lead.urgency === "emergency" ? "Emergency" : "",
    lead.direct ? "Asked you directly" : "",
    leadState(lead).label,
    serviceName,
    areaText(lead),
    when,
    lead.myQuote ? `Your quote: ${quoteLine(lead.myQuote)}` : quotesSoFar(lead.quoteCount),
  ]
    .filter(Boolean)
    .join(". ");
  return (
    <Card
      onPress={() => router.push(businessHref.lead(lead.id))}
      accessibilityLabel={label}
      accessibilityHint="Opens the request"
      testID={`lead-${lead.id}`}
    >
      <View style={{ gap: 10 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          {service ? <ServiceIcon icon={service.icon} size={20} color={colors.brand600} /> : null}
          <Text color="inkSoft" style={{ flexShrink: 1 }}>
            {serviceName}
          </Text>
        </View>
        <Text size="lg" weight="bold">
          {lead.title}
        </Text>
        <LeadBadges lead={lead} />
        {lead.listing ? (
          <Text>
            {lead.direct ? "Booked from your services" : "First booked with another business"}:{" "}
            <Text weight="bold">{lead.listing.name}</Text>,{" "}
            <Text tabular weight="bold">
              {listingPrice(lead.listing)}
            </Text>
          </Text>
        ) : null}
        <View style={{ gap: 4 }}>
          <IconLine icon={MapPin}>{areaText(lead)}</IconLine>
          <IconLine icon={startsAt ? CalendarCheck : CalendarClock}>{when}</IconLine>
          <IconLine icon={Clock}>{`Posted ${formatDateTime(lead.createdAt)}`}</IconLine>
        </View>
        <View style={{ borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10, gap: 2 }}>
          {lead.myQuote ? (
            <Text>
              Your quote:{" "}
              <Text weight="bold" tabular>
                {quoteLine(lead.myQuote)}
              </Text>
            </Text>
          ) : null}
          <Text color="inkSoft">{quotesSoFar(lead.quoteCount)}</Text>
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
