// A request booked with this business: the customer's details, with Call,
// WhatsApp and the address in maps, and "Mark as done". The website's
// Booked panel in src/app/business/requests/[id]/page.tsx.
import { useState, type ReactNode } from "react";
import { Linking, Platform, View } from "react-native";
import { CalendarPlus, CircleCheck, MapPin, MessageCircle, Navigation, Phone } from "lucide-react-native";
import { appointmentText, directionsUrl, googleCalendarUrl, wazeUrl } from "@shared/appointments";
import type { Lead } from "@shared/types";
import { BookingChanges, MoveNotice } from "@/components/appointments/booking-changes";
import { Badge, Button, Card, Heading, Notice, Text, confirm, showMessage, useLargeText } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { colors } from "@/lib/theme";
import { quoteLine } from "./lead-card";

// "082 123 4567" -> "27821234567" for a wa.me link; other formats get none.
function whatsappNumber(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (/^0\d{9}$/.test(digits)) return `27${digits.slice(1)}`;
  if (/^27\d{9}$/.test(digits)) return digits;
  return null;
}

function mapsUrl(address: string) {
  const q = encodeURIComponent(address);
  // Android offers the phone's maps apps; elsewhere Google Maps on the web.
  return Platform.OS === "android" ? `geo:0,0?q=${q}` : `https://www.google.com/maps/search/?api=1&query=${q}`;
}

async function open(url: string, fallback: string) {
  try {
    await Linking.openURL(url);
  } catch {
    showMessage("Couldn't open that", fallback);
  }
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ gap: 4, paddingTop: 16, borderTopWidth: 1, borderTopColor: colors.line }}>
      <Text color="inkSoft">{label}</Text>
      {typeof children === "string" ? (
        <Text size="lg" selectable>
          {children}
        </Text>
      ) : (
        children
      )}
    </View>
  );
}

export function BookedPanel({
  lead,
  contact,
  onLead,
}: {
  lead: Lead;
  contact: NonNullable<Lead["contact"]>;
  onLead: (lead: Lead) => void;
}) {
  const large = useLargeText();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const done = lead.status === "done";
  const tel = contact.phone.replace(/[^\d+]/g, "");
  const whatsapp = whatsappNumber(contact.phone);
  const address = [contact.address, lead.location.label].filter(Boolean).join(", ");
  const at = "lat" in lead.location ? lead.location : undefined;
  const appointment = lead.appointment;
  const startsAt = appointment?.startsAt ?? null;
  const first = contact.name.split(" ")[0] || "the customer";

  async function markDone() {
    const sure = await confirm({
      title: "Mark this job as done?",
      message: "Do this once the work is finished. It moves to Done in your bookings.",
      confirmText: "Mark as done",
      cancelText: "Not yet",
    });
    if (!sure) return;
    setError(null);
    setSaving(true);
    try {
      const { lead: next } = await api.markLeadDone(lead.id);
      onLead(next);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card panel style={{ gap: 16 }} testID="booked">
      <View style={{ gap: 8 }}>
        {done ? <Badge tone="done">Done</Badge> : <Badge tone="booked">Booked with you</Badge>}
        <Heading size="xl">
          {done ? "Customer details" : startsAt ? `Confirmed: ${appointmentText(startsAt, appointment?.hours)}` : "Customer details"}
        </Heading>
        <Text color="inkSoft">
          {done
            ? "You marked this job as done. Thanks for using LekkerFix."
            : startsAt
              ? `${first} accepted your quote and this time. Only you can see these details.`
              : "Contact them to confirm the time. Only you can see these details."}
        </Text>
      </View>

      {!done && appointment?.move ? (
        <MoveNotice
          move={appointment.move}
          hours={appointment.hours}
          me="business"
          other={first}
          onAnswer={async (accept) => onLead((await api.answerLeadNewTime(lead.id, { accept, startsAt: appointment.move?.startsAt })).lead)}
        />
      ) : null}

      {!done && startsAt ? (
        <Button
          variant="secondary"
          icon={CalendarPlus}
          onPress={() =>
            void open(
              googleCalendarUrl({
                uid: lead.id,
                title: `LekkerFix: ${lead.title}`,
                startsAt,
                hours: appointment?.hours ?? null,
                details: `${contact.name}, ${contact.phone}. Request #${lead.number}.`,
                location: address,
              }),
              "Add it to your calendar by hand.",
            )
          }
          fullWidth
          testID="add-to-calendar"
        >
          Add to calendar
        </Button>
      ) : null}

      <Row label="Name">
        <Text size="xl" weight="bold" selectable>
          {contact.name}
        </Text>
      </Row>

      <Row label="Phone">
        <View style={{ gap: 12 }}>
          <Text size="xl" weight="bold" tabular selectable>
            {contact.phone}
          </Text>
          <View style={{ flexDirection: large ? "column" : "row", gap: 8 }}>
            <Button
              size={done ? "md" : "lg"}
              variant={done ? "secondary" : "primary"}
              icon={Phone}
              onPress={() => void open(`tel:${tel}`, `Call ${contact.phone} from your phone.`)}
              accessibilityLabel={`Call ${contact.name}`}
              fullWidth={large || !whatsapp}
              style={large || !whatsapp ? undefined : { flex: 1 }}
              testID="call"
            >
              Call
            </Button>
            {whatsapp ? (
              <Button
                size={done ? "md" : "lg"}
                variant="secondary"
                icon={MessageCircle}
                onPress={() => void open(`https://wa.me/${whatsapp}`, `Message ${contact.phone} on WhatsApp.`)}
                accessibilityLabel={`WhatsApp ${contact.name}`}
                fullWidth={large}
                style={large ? undefined : { flex: 1 }}
                testID="whatsapp"
              >
                WhatsApp
              </Button>
            ) : null}
          </View>
        </View>
      </Row>

      <Row label="Address">
        <View style={{ gap: 12 }}>
          <Text size="lg" selectable>
            {address}
          </Text>
          <Button variant="secondary" icon={Navigation} onPress={() => void open(directionsUrl(address, at), address)} testID="directions">
            Directions
          </Button>
          <View style={{ flexDirection: large ? "column" : "row", gap: 8 }}>
            <Button
              variant="secondary"
              icon={MapPin}
              onPress={() => void open(mapsUrl(address), address)}
              fullWidth={large}
              style={large ? undefined : { flex: 1 }}
              testID="open-maps"
            >
              Other maps
            </Button>
            <Button
              variant="secondary"
              onPress={() => void open(wazeUrl(address, at), address)}
              fullWidth={large}
              style={large ? undefined : { flex: 1 }}
              testID="waze"
            >
              Waze
            </Button>
          </View>
        </View>
      </Row>

      {contact.accessNotes ? <Row label="Access notes">{contact.accessNotes}</Row> : null}

      {lead.myQuote ? (
        <Row label="Your quote">
          <Text size="lg" weight="bold" tabular>
            {quoteLine(lead.myQuote)}
          </Text>
        </Row>
      ) : null}

      {!done ? (
        <View style={{ gap: 12, paddingTop: 16, borderTopWidth: 1, borderTopColor: colors.line }}>
          <Text color="inkSoft">Finished the work? Mark it as done so it moves out of your bookings.</Text>
          {error ? <Notice tone="error">{error}</Notice> : null}
          <Button variant="secondary" icon={CircleCheck} onPress={markDone} loading={saving} loadingText="Saving…" fullWidth testID="mark-done">
            Mark as done
          </Button>
          <BookingChanges
            other={first}
            moving={appointment?.move?.by === "business"}
            onMove={async (input) => onLead((await api.askLeadNewTime(lead.id, input)).lead)}
            onCancel={async (reason) => onLead((await api.cancelLeadBooking(lead.id, reason)).lead)}
          />
        </View>
      ) : null}
    </Card>
  );
}
