// A request as a business sees it, in lists: the website's
// src/app/business/lead-card.tsx.
import { View } from "react-native";
import { router } from "expo-router";
import {
  CalendarCheck,
  CalendarClock,
  CalendarRange,
  Clock,
  Hourglass,
  MapPin,
  MessageCircle,
  type LucideIcon,
} from "lucide-react-native";
import { appointmentText } from "@shared/appointments";
import { estimateText, formatDateTime, whenText } from "@shared/jobs";
import { listingPrice } from "@shared/prices";
import type { Lead, Service } from "@shared/types";
import { Badge, Card, ServiceIcon, Text, type BadgeTone } from "@/components/ui";
import { businessHref } from "@/lib/routes";
import { colors } from "@/lib/theme";

// How a request stands for this business, as a badge with an icon and words.
export function leadState(lead: Lead): { label: string; tone: BadgeTone; icon?: LucideIcon } {
  if (lead.status === "done") {
    return { label: lead.completionConfirmedAt ? "Completed" : "Completed, waiting for the customer", tone: "done" };
  }
  if (lead.status === "booked" && lead.appointment) return { label: "Appointment confirmed", tone: "booked" };
  if (lead.status === "booked") return { label: "Accepted, set a time", tone: "accepted" };
  if (lead.status === "cancelled") {
    return { label: lead.cancelledBy === "business" ? "You cancelled" : "Customer cancelled", tone: "cancelled" };
  }
  return { label: "Waiting for your answer", tone: "waiting", icon: Hourglass };
}

export function kmText(km: number) {
  if (km < 1) return "under 1 km away";
  return `${km < 10 ? km.toFixed(1).replace(/\.0$/, "") : Math.round(km)} km away`;
}

// A message from the customer the business hasn't answered yet.
export function hasNewMessage(lead: Lead) {
  return lead.lastMessage?.from === "customer" && lead.status !== "cancelled";
}

export function areaText(lead: Lead) {
  return `${lead.location.label}${lead.km !== undefined ? `, ${kmText(lead.km)}` : ""}`;
}

// Emergency, a new message and where the request stands.
export function LeadBadges({ lead }: { lead: Lead }) {
  const state = leadState(lead);
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {lead.urgency === "emergency" ? <Badge tone="emergency">Emergency</Badge> : null}
      {hasNewMessage(lead) ? (
        <Badge tone="brand" icon={MessageCircle}>
          New message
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
  const estimate = !startsAt && lead.status === "booked" && lead.estimate ? `Estimated ${estimateText(lead.estimate)}` : null;
  const when = startsAt
    ? `${appointmentText(startsAt, lead.appointment?.hours)}${lead.appointment?.move ? " (new time asked)" : ""}`
    : (estimate ?? whenText(lead, service?.booking ?? "quote"));
  const label = [
    lead.title,
    lead.urgency === "emergency" ? "Emergency" : "",
    hasNewMessage(lead) ? "New message" : "",
    leadState(lead).label,
    serviceName,
    areaText(lead),
    when,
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
            Chosen from your services:{" "}
            <Text weight="bold">{lead.listing.name}</Text>,{" "}
            <Text tabular weight="bold">
              {listingPrice(lead.listing)}
            </Text>
          </Text>
        ) : null}
        <View style={{ gap: 4 }}>
          <IconLine icon={MapPin}>{areaText(lead)}</IconLine>
          <IconLine icon={startsAt ? CalendarCheck : estimate ? CalendarRange : CalendarClock}>{when}</IconLine>
          <IconLine icon={Clock}>{`Posted ${formatDateTime(lead.createdAt)}`}</IconLine>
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
