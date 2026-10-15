// One request, as the business sees it (the website's
// /business/requests/[id]): what the customer needs, photos, the area and
// distance (the street address only once booked), when; then the quote
// form, the customer's details once booked, or why it's closed.
import { useCallback, type ReactNode } from "react";
import { View } from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import { CalendarClock, Clock, MapPin, MessageSquare, UserRound, type LucideIcon } from "lucide-react-native";
import { getService } from "@shared/data";
import { formatDateTime, whenText } from "@shared/jobs";
import { listingPrice } from "@shared/prices";
import { BookedPanel } from "@/components/business/booked-panel";
import { LeadBadges, areaText, leadState, quoteLine, quotesSoFar } from "@/components/business/lead-card";
import { Photos } from "@/components/business/photos";
import { QuotePanel } from "@/components/business/quote-panel";
import { RequireBusiness } from "@/components/business/require-business";
import { useResource } from "@/components/business/use-resource";
import { Card, ErrorView, LoadingView, Notice, Screen, ServiceIcon, Text } from "@/components/ui";
import { api } from "@/lib/api";
import { useCatalog } from "@/lib/catalog";
import { param } from "@/lib/routes";
import { colors, radii } from "@/lib/theme";

export default function LeadScreen() {
  const id = param(useLocalSearchParams<{ id: string }>().id);
  return <RequireBusiness>{() => <Lead id={id} />}</RequireBusiness>;
}

function Detail({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: ReactNode }) {
  return (
    <View style={{ flexDirection: "row", gap: 12 }}>
      <View style={{ paddingTop: 2 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Icon size={20} color={colors.inkSoft} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text size="sm" color="inkSoft">
          {label}
        </Text>
        <Text selectable>{children}</Text>
      </View>
    </View>
  );
}

function Lead({ id }: { id: string }) {
  const catalog = useCatalog();
  const load = useCallback(() => api.getLead(id), [id]);
  const res = useResource(load);

  if (res.loading) {
    return (
      <Screen scroll={false} background="canvas">
        <Stack.Screen options={{ title: "Request" }} />
        <LoadingView />
      </Screen>
    );
  }
  if (!res.data) {
    return (
      <Screen scroll={false} background="canvas">
        <Stack.Screen options={{ title: "Request" }} />
        <ErrorView error={res.error} onRetry={res.retry} />
      </Screen>
    );
  }

  const { lead } = res.data;
  const setLead = (next: typeof lead) => res.setData({ lead: next });
  const service = getService(catalog, lead.service);
  const booking = service?.booking ?? "quote";
  const customer = lead.customerFirstName || "the customer";
  const canQuote =
    !lead.contact &&
    lead.status === "open" &&
    (!lead.myQuote || lead.myQuote.status === "sent" || lead.myQuote.status === "withdrawn");

  return (
    <Screen background="canvas" refreshing={res.refreshing} onRefresh={res.refresh} gap={20} testID="lead">
      <Stack.Screen options={{ title: `Request #${lead.number}` }} />

      {res.refreshError && !res.refreshing ? <Notice tone="error">{res.refreshError}</Notice> : null}

      <Card style={{ padding: 20, borderRadius: radii["3xl"], gap: 16 }}>
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              {service ? <ServiceIcon icon={service.icon} size={16} /> : null}
              <Text size="sm" color="inkSoft">
                {service?.name ?? "Home service"}
              </Text>
            </View>
            <LeadBadges lead={lead} />
          </View>
          <Text size="xl" weight="semibold" tracking="tight" accessibilityRole="header" selectable>
            {lead.title}
          </Text>
          {lead.problem && lead.problem !== lead.title ? (
            <Text weight="medium" selectable>
              {lead.problem}
            </Text>
          ) : null}
          {lead.description ? (
            <Text color="inkSoft" selectable>
              {lead.description}
            </Text>
          ) : null}
        </View>

        {lead.listing ? (
          <View style={{ padding: 16, borderRadius: radii["2xl"], backgroundColor: colors.brand50, borderWidth: 1, borderColor: colors.brand100, gap: 2 }}>
            <Text size="sm" weight="semibold" color="brand700">
              {lead.direct ? "Booked from your services" : "First booked with another business"}
            </Text>
            <Text weight="medium">{lead.listing.name}</Text>
            <Text size="sm">
              {listingPrice(lead.listing)}
              {lead.listing.duration ? ` · ${lead.listing.duration}` : ""}
            </Text>
          </View>
        ) : null}

        <View style={{ gap: 14 }}>
          <Detail icon={CalendarClock} label="When">
            {whenText(lead, booking)}
          </Detail>
          <Detail icon={MapPin} label="Area">
            {areaText(lead)}
          </Detail>
          <Detail icon={UserRound} label="Customer">
            {lead.customerFirstName || "Not given"}
          </Detail>
          <Detail icon={Clock} label="Posted">
            {formatDateTime(lead.createdAt)}
          </Detail>
          <Detail icon={MessageSquare} label="Quotes">
            {quotesSoFar(lead.quoteCount)}
          </Detail>
        </View>

        <Photos photos={lead.photos} from={customer} />
      </Card>

      {lead.contact ? (
        <BookedPanel lead={lead} contact={lead.contact} onLead={setLead} />
      ) : canQuote ? (
        <QuotePanel lead={lead} booking={booking} customer={customer} onLead={setLead} />
      ) : (
        <Card style={{ padding: 20, borderRadius: radii["3xl"], gap: 4 }} testID="closed">
          <Text size="lg" weight="semibold" accessibilityRole="header">
            This request is closed
          </Text>
          <Text color="inkSoft">{leadState(lead)?.label ?? "It's no longer open for quotes"}.</Text>
          {lead.myQuote ? (
            <Text size="sm" style={{ marginTop: 8 }}>
              You quoted{" "}
              <Text size="sm" weight="semibold">
                {quoteLine(lead.myQuote)}
              </Text>
              .
            </Text>
          ) : null}
        </Card>
      )}
    </Screen>
  );
}
