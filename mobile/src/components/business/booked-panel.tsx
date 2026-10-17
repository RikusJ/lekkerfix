// A request booked with this business: the customer's details, with Call,
// WhatsApp and the address in maps, and "Mark as done". The website's
// Booked panel in src/app/business/requests/[id]/page.tsx.
import { useState, type ReactNode } from "react";
import { Linking, Platform, View } from "react-native";
import { CircleCheck, MapPin, MessageCircle, Phone } from "lucide-react-native";
import type { Lead } from "@shared/types";
import { Button, Notice, Text, confirm, showMessage } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { colors, radii } from "@/lib/theme";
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
    <View style={{ gap: 2 }}>
      <Text size="sm" color="inkSoft">
        {label}
      </Text>
      {typeof children === "string" ? <Text selectable>{children}</Text> : children}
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
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const done = lead.status === "done";
  const tel = contact.phone.replace(/[^\d+]/g, "");
  const whatsapp = whatsappNumber(contact.phone);
  const address = [contact.address, lead.location.label].filter(Boolean).join(", ");

  async function markDone() {
    const sure = await confirm({
      title: "Mark this job as done?",
      message: "Do this once the work is finished. It moves to Done in your bookings.",
      confirmText: "Mark as done",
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
    <View
      testID="booked"
      style={{ padding: 20, borderRadius: radii["3xl"], borderWidth: 2, borderColor: colors.emerald200, backgroundColor: colors.white, gap: 16 }}
    >
      <View style={{ gap: 4 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <CircleCheck size={16} color={colors.emerald700} />
          <Text size="sm" weight="semibold" color="emerald700">
            {done ? "Done" : "Booked with you"}
          </Text>
        </View>
        <Text size="lg" weight="semibold" accessibilityRole="header">
          Customer details
        </Text>
        <Text size="sm" color="inkSoft">
          {done ? "You marked this job as done. Thanks for using LekkerFix." : "Contact them to confirm the time. Only you can see these details."}
        </Text>
      </View>

      <Row label="Name">
        <Text weight="medium" selectable>
          {contact.name}
        </Text>
      </Row>

      <Row label="Phone">
        <View style={{ gap: 8 }}>
          <Text weight="medium" selectable>
            {contact.phone}
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <Button size="sm" variant="secondary" icon={Phone} onPress={() => void open(`tel:${tel}`, `Call ${contact.phone} from your phone.`)} testID="call">
              Call
            </Button>
            {whatsapp ? (
              <Button
                size="sm"
                variant="secondary"
                icon={MessageCircle}
                onPress={() => void open(`https://wa.me/${whatsapp}`, `Message ${contact.phone} on WhatsApp.`)}
                testID="whatsapp"
              >
                WhatsApp
              </Button>
            ) : null}
          </View>
        </View>
      </Row>

      <Row label="Address">
        <View style={{ gap: 8 }}>
          <Text selectable>{address}</Text>
          <Button size="sm" variant="secondary" icon={MapPin} onPress={() => void open(mapsUrl(address), address)} testID="open-maps">
            Open in maps
          </Button>
        </View>
      </Row>

      {contact.accessNotes ? <Row label="Access notes">{contact.accessNotes}</Row> : null}

      {lead.myQuote ? (
        <Row label="Your quote">
          <Text weight="medium">{quoteLine(lead.myQuote)}</Text>
        </Row>
      ) : null}

      {!done ? (
        <View style={{ gap: 12 }}>
          {error ? <Notice tone="error">{error}</Notice> : null}
          <Button onPress={markDone} loading={saving} loadingText="Saving…" fullWidth testID="mark-done">
            Mark as done
          </Button>
        </View>
      ) : null}
    </View>
  );
}
