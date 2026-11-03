// One request, as the business sees it (the website's
// /business/requests/[id]): what the customer needs, photos, the area and
// distance, when; who chose you with Call and WhatsApp, and the form to
// accept it with a time or turn it down. Booked and closed requests lead
// with that, so Call is at the top. Then the messages with the customer,
// and their review once the job is done.
import { useCallback, useRef, type ReactNode } from "react";
import { View, type ScrollViewInstance } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { CalendarClock, Clock, MapPin, UserRound, type LucideIcon } from "lucide-react-native";
import { getService } from "@shared/data";
import { formatDateTime, whenText } from "@shared/jobs";
import { listingPrice } from "@shared/prices";
import type { Lead as LeadData, Service } from "@shared/types";
import { AcceptPanel, LeadConversation, ReviewCard, capitalise } from "@/components/business/accept-panel";
import { BookedPanel } from "@/components/business/booked-panel";
import { LeadBadges, areaText, leadState } from "@/components/business/lead-card";
import { Photos } from "@/components/business/photos";
import { RequireBusiness } from "@/components/business/require-business";
import { useResource } from "@/components/business/use-resource";
import { Badge, Button, Card, ErrorView, Heading, LoadingView, Notice, Screen, ServiceIcon, Text, showMessage } from "@/components/ui";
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
  const details = <RequestCard lead={lead} service={service} booking={booking} customer={customer} />;

  return (
    <Screen refreshing={res.refreshing} onRefresh={res.refresh} gap={24} scrollRef={scrollRef} testID="lead">
      <Stack.Screen options={{ title: `Request #${lead.number}` }} />

      {res.refreshError && !res.refreshing ? <Notice tone="error">{res.refreshError}</Notice> : null}

      {lead.status === "open" ? (
        <>
          {details}
          <AcceptPanel
            lead={lead}
            customer={customer}
            onLead={(next) => {
              setLead(next);
              // Accepted: the top of the screen now shows the estimate.
              scrollRef.current?.scrollTo({ y: 0, animated: true });
            }}
            onDeclined={() => {
              showMessage("Request turned down", `${capitalise(customer)} is told, and can choose another business.`);
              router.back();
            }}
            scrollRef={scrollRef}
          />
        </>
      ) : (
        <>
          {lead.status === "cancelled" || !lead.contact ? <Closed lead={lead} /> : (
            <BookedPanel
              lead={lead}
              contact={lead.contact}
              onLead={(next) => {
                setLead(next);
                scrollRef.current?.scrollTo({ y: 0, animated: true });
              }}
              onHandedBack={() => {
                showMessage("Job handed back", `${capitalise(customer)} is told why, and can choose another business.`);
                router.back();
              }}
            />
          )}
          {details}
        </>
      )}
      {lead.review ? <ReviewCard review={lead.review} customer={customer} /> : null}
      <LeadConversation lead={lead} customer={customer} onLead={setLead} />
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
            Chosen from your services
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
      </View>

      <Photos photos={lead.photos} from={customer} />
    </Card>
  );
}

// Why the request is closed.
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
            {lead.cancelledBy === "business" ? "You cancelled this appointment" : `${lead.customerFirstName || "The customer"} cancelled this job`}
          </Heading>
          {lead.cancelReason ? <Text>Reason: “{lead.cancelReason}”</Text> : null}
        </>
      ) : (
        <>
          <Heading size="xl">This request is closed</Heading>
          <Text color="inkSoft">There&apos;s nothing more to do here.</Text>
        </>
      )}
      <Button variant="secondary" onPress={() => router.back()} style={{ marginTop: 6 }}>
        See your other requests
      </Button>
    </Card>
  );
}
