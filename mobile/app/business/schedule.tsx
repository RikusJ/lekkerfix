// The business's confirmed appointments, day by day: the website's
// /business/schedule. New times customers asked for come first, then each
// day from today, then anything past that isn't marked done.
import { Linking, View } from "react-native";
import { Stack, router } from "expo-router";
import { CalendarDays, CalendarClock, MapPin, Navigation, Phone, UserRound } from "lucide-react-native";
import { appointmentText, directionsUrl, localDay, longDayLabel, timeRange } from "@shared/appointments";
import { getService } from "@shared/data";
import { estimateText } from "@shared/jobs";
import type { Lead, OwnBusiness } from "@shared/types";
import { IconLine } from "@/components/business/lead-card";
import { RequireBusiness } from "@/components/business/require-business";
import { useResource } from "@/components/business/use-resource";
import { Badge, Button, Card, EmptyState, ErrorView, Heading, LoadingView, Screen, Text, showMessage, useLargeText } from "@/components/ui";
import { api } from "@/lib/api";
import { useCatalog } from "@/lib/catalog";
import { businessHref } from "@/lib/routes";
import { colors } from "@/lib/theme";
import { formatPhone } from "@shared/phone";

const title = "Schedule";

export default function ScheduleScreen() {
  return <RequireBusiness>{(business) => <Schedule business={business} />}</RequireBusiness>;
}

async function open(url: string, fallback: string) {
  try {
    await Linking.openURL(url);
  } catch {
    showMessage("Couldn't open that", fallback);
  }
}

function Schedule({ business }: { business: OwnBusiness }) {
  const res = useResource(api.getLeads);

  if (res.loading) {
    return (
      <Screen scroll={false}>
        <Stack.Screen options={{ title }} />
        <LoadingView />
      </Screen>
    );
  }
  if (!res.data) {
    return (
      <Screen scroll={false}>
        <Stack.Screen options={{ title }} />
        <ErrorView error={res.error} onRetry={res.retry} />
      </Screen>
    );
  }

  const now = new Date();
  const today = localDay(now);
  const booked = res.data.booked.filter((l) => l.status === "booked");
  const toAnswer = booked.filter((l) => l.appointment?.move?.by === "customer");
  const noTime = booked.filter((l) => !l.appointment?.startsAt);
  const past = booked.filter((l) => l.appointment?.startsAt && localDay(l.appointment.startsAt) < today);
  const days = new Map<string, Lead[]>();
  for (const lead of booked) {
    const startsAt = lead.appointment?.startsAt;
    if (!startsAt || localDay(startsAt) < today) continue;
    const day = localDay(startsAt);
    days.set(day, [...(days.get(day) ?? []), lead]);
  }

  return (
    <Screen refreshing={res.refreshing} onRefresh={res.refresh} gap={28} testID="schedule">
      <Stack.Screen options={{ title }} />
      {!booked.length ? (
        <EmptyState
          icon={CalendarDays}
          title="No appointments yet"
          message={
            business.status === "approved"
              ? "When you set the time you agreed with a customer, the appointment shows here on its day, with the address and their number. Accepted jobs without a time show here too."
              : "Once your business is approved and you accept requests, appointments show here."
          }
          action={
            <Button variant="secondary" onPress={() => router.navigate(businessHref.home)}>
              See requests
            </Button>
          }
        />
      ) : (
        <>
          {toAnswer.length ? (
            <Group title="New times to answer" intro="These customers asked to move their appointment. Open one to answer.">
              {toAnswer.map((lead) => (
                <Item key={lead.id} lead={lead} showDay />
              ))}
            </Group>
          ) : null}
          {[...days.entries()].map(([day, list]) => (
            <Group key={day} title={longDayLabel(day, now)}>
              {list.map((lead) => (
                <Item key={lead.id} lead={lead} />
              ))}
            </Group>
          ))}
          {noTime.length ? (
            <Group
              title="Accepted, time still to agree"
              intro="Not appointments yet. Agree the exact time with the customer, then open the job and set the appointment."
            >
              {noTime.map((lead) => (
                <Item key={lead.id} lead={lead} />
              ))}
            </Group>
          ) : null}
          {past.length ? (
            <Group title="Earlier, not marked completed" intro="Finished? Open the job and mark it as completed.">
              {past.map((lead) => (
                <Item key={lead.id} lead={lead} showDay />
              ))}
            </Group>
          ) : null}
        </>
      )}
    </Screen>
  );
}

function Group({ title, intro, children }: { title: string; intro?: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 12 }}>
      <View style={{ gap: 4 }}>
        <Heading size="xl">{title}</Heading>
        {intro ? <Text color="inkSoft">{intro}</Text> : null}
      </View>
      {children}
    </View>
  );
}

function Item({ lead, showDay = false }: { lead: Lead; showDay?: boolean }) {
  const catalog = useCatalog();
  const large = useLargeText();
  const service = getService(catalog, lead.service);
  const contact = lead.contact;
  const appointment = lead.appointment;
  const startsAt = appointment?.startsAt;
  const address = [contact?.address, lead.location.label].filter(Boolean).join(", ");
  const at = "lat" in lead.location ? lead.location : undefined;
  const move = appointment?.move;
  const time = startsAt
    ? showDay
      ? appointmentText(startsAt, appointment?.hours)
      : timeRange(startsAt, appointment?.hours)
    : lead.estimate
      ? `Estimated ${estimateText(lead.estimate)}`
      : "Time to agree";
  return (
    <Card style={{ gap: 12 }} testID={`appointment-${lead.id}`}>
      <Text size="2xl" weight="bold" tabular>
        {time}
      </Text>
      <View style={{ gap: 4 }}>
        <Text color="inkSoft">{service?.name ?? "Home service"}</Text>
        <Text size="lg" weight="bold">
          {lead.title}
        </Text>
      </View>
      {move ? (
        <Badge tone="brand" icon={CalendarClock}>
          {`${move.by === "customer" ? "Asked to move to" : "You asked to move to"} ${appointmentText(move.startsAt, appointment?.hours)}`}
        </Badge>
      ) : null}
      <View style={{ gap: 4 }}>
        {contact ? <IconLine icon={UserRound}>{`${contact.name}, ${formatPhone(contact.phone)}`}</IconLine> : null}
        <IconLine icon={MapPin}>{address}</IconLine>
      </View>
      <View style={{ borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12, gap: 8 }}>
        <Button onPress={() => router.push(businessHref.lead(lead.id))} fullWidth testID={`open-${lead.id}`}>
          Open
        </Button>
        <View style={{ flexDirection: large ? "column" : "row", gap: 8 }}>
          <Button
            variant="secondary"
            icon={Navigation}
            onPress={() => void open(directionsUrl(address, at), address)}
            fullWidth={large}
            style={large ? undefined : { flex: 1 }}
          >
            Directions
          </Button>
          {contact ? (
            <Button
              variant="secondary"
              icon={Phone}
              onPress={() => void open(`tel:${contact.phone.replace(/[^\d+]/g, "")}`, `Call ${formatPhone(contact.phone)}.`)}
              accessibilityLabel={`Call ${contact.name}`}
              fullWidth={large}
              style={large ? undefined : { flex: 1 }}
            >
              Call
            </Button>
          ) : null}
        </View>
      </View>
    </Card>
  );
}
