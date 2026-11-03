// A request this business accepted: the customer's details, with Call,
// WhatsApp and the address in maps. Accepted without a time yet: the
// estimate, "Set the appointment", "Change the estimate" and "Hand it back".
// With an appointment: calendar, move, cancel and "Mark as completed". The
// website's Booked panel in src/app/business/requests/[id]/page.tsx.
import { useState, type ReactNode } from "react";
import { Linking, Platform, View } from "react-native";
import { CalendarPlus, CircleCheck, MapPin, MessageCircle, Navigation, Phone } from "lucide-react-native";
import { appointmentText, directionsUrl, googleCalendarUrl, wazeUrl } from "@shared/appointments";
import { estimateText, formatDateTime } from "@shared/jobs";
import { listingPrice } from "@shared/prices";
import type { Lead } from "@shared/types";
import { BookingChanges, MoveNotice } from "@/components/appointments/booking-changes";
import { Badge, Button, Card, Heading, Notice, Text, confirm, showMessage, useLargeText } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { colors } from "@/lib/theme";
import { AcceptedActions } from "./accepted-actions";
import { leadState } from "./lead-card";
import { formatPhone } from "@shared/phone";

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
  onHandedBack,
}: {
  lead: Lead;
  contact: NonNullable<Lead["contact"]>;
  onLead: (lead: Lead) => void;
  // After handing it back, when it no longer shows.
  onHandedBack: () => void;
}) {
  const large = useLargeText();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const done = lead.status === "done";
  // Accepted, but the exact time isn't agreed yet.
  const accepted = lead.status === "booked" && !lead.appointment;
  const state = leadState(lead);
  const tel = contact.phone.replace(/[^\d+]/g, "");
  const whatsapp = whatsappNumber(contact.phone);
  const address = [contact.address, lead.location.label].filter(Boolean).join(", ");
  const at = "lat" in lead.location ? lead.location : undefined;
  const appointment = lead.appointment;
  const startsAt = appointment?.startsAt ?? null;
  const first = contact.name.split(" ")[0] || "the customer";

  async function markDone() {
    const sure = await confirm({
      title: "Is the job finished?",
      message: `${first.charAt(0).toUpperCase() + first.slice(1)} is asked to confirm it's done, and can then leave a review.`,
      confirmText: "Yes, mark it completed",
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
        <Badge tone={state.tone} icon={state.icon}>
          {state.label}
        </Badge>
        <Heading size="xl">
          {done
            ? "You marked this job as completed"
            : startsAt
              ? `Appointment confirmed: ${appointmentText(startsAt, appointment?.hours)}`
              : `Agree the exact time with ${first}`}
        </Heading>
        {accepted && lead.estimate ? (
          <Text>
            Your estimate: <Text weight="bold">{estimateText(lead.estimate)}</Text>
          </Text>
        ) : null}
        {accepted && lead.estimate?.updatedAt ? <Text color="inkSoft">{`Updated ${formatDateTime(lead.estimate.updatedAt)}`}</Text> : null}
        <Text color="inkSoft">
          {done
            ? lead.completionConfirmedAt
              ? `${first} confirmed the job is done. Thanks for using LekkerFix.`
              : `Waiting for ${first} to confirm it's done. They can also tell the LekkerFix team if something isn't right.`
            : accepted
              ? `You accepted ${first}'s request. Call, WhatsApp or message ${first} to agree the day and start time, then set the appointment. Only you can see these details.`
              : `Only you can see ${first}'s details.`}
        </Text>
      </View>

      {accepted ? <AcceptedActions lead={lead} customer={first} onLead={onLead} onHandedBack={onHandedBack} /> : null}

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
                details: `${contact.name}, ${formatPhone(contact.phone)}. Request #${lead.number}.`,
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
            {formatPhone(contact.phone)}
          </Text>
          <View style={{ flexDirection: large ? "column" : "row", gap: 8 }}>
            <Button
              size={done ? "md" : "lg"}
              variant={done ? "secondary" : "primary"}
              icon={Phone}
              onPress={() => void open(`tel:${tel}`, `Call ${formatPhone(contact.phone)} from your phone.`)}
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

      {lead.listing ? <Row label="Service">{`${lead.listing.name}, ${listingPrice(lead.listing)}`}</Row> : null}

      {!done && !accepted ? (
        <View style={{ gap: 12, paddingTop: 16, borderTopWidth: 1, borderTopColor: colors.line }}>
          <Text color="inkSoft">Finished the work? Mark it as completed. {first} is then asked to confirm.</Text>
          {error ? <Notice tone="error">{error}</Notice> : null}
          <Button variant="secondary" icon={CircleCheck} onPress={markDone} loading={saving} loadingText="Saving…" fullWidth testID="mark-done">
            Mark as completed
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
