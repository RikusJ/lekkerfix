// One request, as the business sees it (the website's
// /business/requests/[id]): what the customer needs, photos, the area and
// distance (the street address only once booked), when; then the quote
// form, the customer's details once booked, or why it's closed. Booked and
// closed requests lead with that, so Call is at the top; so does a request
// you've already quoted on, so your quote is the first thing you see.
import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { View, type ScrollViewInstance } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { CalendarClock, Clock, MapPin, MessageSquare, UserRound, type LucideIcon } from "lucide-react-native";
import { getService } from "@shared/data";
import { formatDateTime, whenText } from "@shared/jobs";
import { listingPrice } from "@shared/prices";
import type { Lead as LeadData, Service } from "@shared/types";
import { BookedPanel } from "@/components/business/booked-panel";
import { LeadBadges, areaText, leadState, quoteLine, quotesSoFar } from "@/components/business/lead-card";
import { Photos } from "@/components/business/photos";
import { QuotePanel } from "@/components/business/quote-panel";
import { RequireBusiness } from "@/components/business/require-business";
import { useResource } from "@/components/business/use-resource";
import { Badge, Card, ErrorView, Heading, LoadingView, Notice, Screen, ServiceIcon, Text, showMessage } from "@/components/ui";
import { api } from "@/lib/api";
import { useCatalog } from "@/lib/catalog";
import { param } from "@/lib/routes";
import { colors } from "@/lib/theme";

export default function LeadScreen() {
  const id = param(useLocalSearchParams<{ id: string }>().id);
  return <RequireBusiness>{() => <Lead id={id} />}</RequireBusiness>;
}

function Detail({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: ReactNode }) {
  return (
    <View style={{ flexDirection: "row", gap: 12 }}>
      <View style={{ paddingTop: 3 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Icon size={22} color={colors.inkSoft} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text color="inkSoft">{label}</Text>
        <Text size="lg" selectable>
          {children}
        </Text>
      </View>
    </View>
  );
}

function Lead({ id }: { id: string }) {
  const catalog = useCatalog();
  const load = useCallback(() => api.getLead(id), [id]);
  const res = useResource(load);
  const scrollRef = useRef<ScrollViewInstance>(null);

  // Once a quote is sent it moves to the top of the screen, so take the
  // business there to see it (and the "Your quote is sent." note).
  const hasQuote = !!res.data?.lead.myQuote;
  const hadQuote = useRef(hasQuote);
  useEffect(() => {
    if (hasQuote && !hadQuote.current) scrollRef.current?.scrollTo({ y: 0, animated: true });
    hadQuote.current = hasQuote;
  }, [hasQuote]);

  if (res.loading) {
    return (
      <Screen scroll={false}>
        <Stack.Screen options={{ title: "Request" }} />
        <LoadingView />
      </Screen>
    );
  }
  if (!res.data) {
    return (
      <Screen scroll={false}>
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
  const details = <RequestCard key="details" lead={lead} service={service} booking={booking} customer={customer} />;
  const quotePanel = (
    <QuotePanel
      key="quote"
      lead={lead}
      booking={booking}
      customer={customer}
      onLead={setLead}
      onDeclined={() => {
        showMessage("Request turned down", `${customer} is told, and the request has gone to other businesses near them.`);
        router.back();
      }}
      scrollRef={scrollRef}
    />
  );

  return (
    <Screen refreshing={res.refreshing} onRefresh={res.refresh} gap={24} scrollRef={scrollRef} testID="lead">
      <Stack.Screen options={{ title: `Request #${lead.number}` }} />

      {res.refreshError && !res.refreshing ? <Notice tone="error">{res.refreshError}</Notice> : null}

      {lead.contact ? (
        <>
          <BookedPanel lead={lead} contact={lead.contact} onLead={setLead} />
          {details}
        </>
      ) : canQuote ? (
        // Keyed, so the quote panel keeps its state when it moves up.
        lead.myQuote ? (
          [quotePanel, details]
        ) : (
          [details, quotePanel]
        )
      ) : (
        <>
          <Closed lead={lead} />
          {details}
        </>
      )}
    </Screen>
  );
}

// What the customer asked for.
function RequestCard({ lead, service, booking, customer }: { lead: LeadData; service?: Service; booking: Service["booking"]; customer: string }) {
  return (
    <Card panel style={{ gap: 20 }} testID="lead-details">
      <View style={{ gap: 10 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          {service ? <ServiceIcon icon={service.icon} size={20} color={colors.brand600} /> : null}
          <Text color="inkSoft" style={{ flexShrink: 1 }}>
            {service?.name ?? "Home service"}
          </Text>
        </View>
        <Text size="2xl" weight="bold" tracking="tight" accessibilityRole="header" selectable>
          {lead.title}
        </Text>
        <LeadBadges lead={lead} />
        {lead.problem && lead.problem !== lead.title ? (
          <Text size="lg" weight="bold" selectable>
            {lead.problem}
          </Text>
        ) : null}
        {lead.description ? <Text selectable>{lead.description}</Text> : null}
      </View>

      {lead.listing ? (
        <Card tone="peach" style={{ gap: 2 }}>
          <Text weight="bold" color="brand700">
            {lead.direct ? "Booked from your services" : "First booked with another business"}
          </Text>
          <Text size="lg" weight="bold">
            {lead.listing.name}
          </Text>
          <Text tabular>
            {listingPrice(lead.listing)}
            {lead.listing.duration ? ` · ${lead.listing.duration}` : ""}
          </Text>
        </Card>
      ) : null}

      <View style={{ gap: 16 }}>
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
  );
}

// Why the request no longer takes quotes.
function Closed({ lead }: { lead: LeadData }) {
  const state = leadState(lead);
  return (
    <Card panel style={{ gap: 10 }} testID="closed">
      <Badge tone={state.tone} icon={state.icon}>
        {state.label}
      </Badge>
      {lead.cancelledBy ? (
        <>
          <Heading size="xl">
            {lead.cancelledBy === "business" ? "You cancelled this appointment" : `${lead.customerFirstName || "The customer"} cancelled this appointment`}
          </Heading>
          {lead.cancelReason ? <Text>Reason: “{lead.cancelReason}”</Text> : null}
        </>
      ) : (
        <>
          <Heading size="xl">This request is closed</Heading>
          <Text color="inkSoft">It no longer takes quotes. There's nothing more you need to do.</Text>
        </>
      )}
      {lead.myQuote ? (
        <Text>
          You quoted{" "}
          <Text weight="bold" tabular>
            {quoteLine(lead.myQuote)}
          </Text>
          .
        </Text>
      ) : null}
    </Card>
  );
}
