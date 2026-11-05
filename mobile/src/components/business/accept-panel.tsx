// A request waiting for this business, like the website's
// src/app/business/requests/[id]/accept-panel.tsx: who chose them (with
// Call and WhatsApp), the form to accept it with an estimate, and a way
// to turn it down with a reason the customer sees. Also the messages with
// the customer and their review, for every request.
import { useState, type RefObject } from "react";
import { View, type ScrollViewInstance } from "react-native";
import { CircleX, Handshake, Star } from "lucide-react-native";
import { checkEstimate, localDay } from "@shared/appointments";
import { estimatePartFor } from "@shared/jobs";
import { listingPrice } from "@shared/prices";
import type { EstimatePart, Lead } from "@shared/types";
import { ContactButtons, Conversation } from "@/components/conversation";
import { Button, Card, Heading, Notice, Stars, Text, TextField, confirm } from "@/components/ui";
import { api, errorMessage, fieldErrors } from "@/lib/api";
import { colors } from "@/lib/theme";
import { EstimateFields, type EstimateValues } from "../appointments/estimate-fields";
import type { Errors } from "./business-fields";
import { problemsText, useFormFocus } from "./form-bits";
import { formatPhone } from "@shared/phone";

export function capitalise(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// The fields in the order they appear, for moving to the first problem.
const fieldOrder = ["start", "end", "part", "message"];

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ gap: 2, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line }}>
      <Text color="inkSoft">{label}</Text>
      <Text size="lg" selectable>
        {value}
      </Text>
    </View>
  );
}

// The customer who chose this business, before it accepts.
function Contact({ lead, contact }: { lead: Lead; contact: NonNullable<Lead["contact"]> }) {
  const first = contact.name.split(" ")[0] || "the customer";
  return (
    <Card panel style={{ gap: 14 }} testID="lead-contact">
      <View style={{ gap: 4 }}>
        <Heading size="xl">{`${capitalise(first)} chose you`}</Heading>
        <Text color="inkSoft">Only you can see these details. Call or WhatsApp {first} if you have questions before you accept.</Text>
      </View>
      <ContactButtons phone={contact.phone} name={first} whatsappText={`Hi ${first}, it's about your LekkerFix request #${lead.number}: ${lead.title}`} />
      <View style={{ gap: 12 }}>
        <Row label="Name" value={contact.name} />
        <Row label="Mobile number" value={formatPhone(contact.phone)} />
        <Row label="Address" value={[contact.address, lead.location.label].filter(Boolean).join(", ")} />
        {contact.accessNotes ? <Row label="Getting in" value={contact.accessNotes} /> : null}
      </View>
    </Card>
  );
}

export function AcceptPanel({
  lead,
  customer,
  onLead,
  onDeclined,
  scrollRef,
}: {
  lead: Lead;
  customer: string;
  onLead: (lead: Lead) => void;
  // After turning it down, when it no longer shows.
  onDeclined: () => void;
  // The screen's scroll view, to move to a field with a problem.
  scrollRef?: RefObject<ScrollViewInstance | null>;
}) {
  // The estimate starts from the day and time of day the customer asked
  // for. A day that has passed is left for the business to choose.
  const [values, setValues] = useState<EstimateValues & { message: string }>(() => ({
    start: lead.preferredDate && lead.preferredDate >= localDay(new Date()) ? lead.preferredDate : "",
    end: "",
    part: lead.urgency === "emergency" ? "any" : estimatePartFor(lead.timeWindow),
    message: "",
  }));
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const focus = useFormFocus(scrollRef);
  const listing = lead.listing;
  const priceNote = listing
    ? `${capitalise(customer)} chose “${listing.name}” (${listingPrice(listing)}). If the job needs a different price, agree it with ${customer} before you start.`
    : `There's no set price for this. Agree the price with ${customer} before you start, by phone or a message here.`;

  async function accept() {
    const checked = checkEstimate(values.start, values.end, values.part);
    const found: Errors = "estimate" in checked ? {} : (checked as Errors);
    setErrors(found);
    if (focus.first(found, fieldOrder)) {
      setError(problemsText(found));
      return;
    }
    setError(null);
    setSending(true);
    try {
      const { lead: next } = await api.acceptLead(lead.id, {
        start: values.start,
        end: values.end || null,
        part: values.part as EstimatePart,
        message: values.message.trim(),
      });
      onLead(next);
    } catch (e) {
      const fields = fieldErrors(e);
      setError(errorMessage(e));
      setErrors(fields);
      if (!focus.first(fields, fieldOrder)) focus.show("send");
    } finally {
      setSending(false);
    }
  }

  return (
    <View style={{ gap: 16 }}>
      {lead.contact ? <Contact lead={lead} contact={lead.contact} /> : null}

      <Card panel style={{ gap: 20, borderWidth: 2, borderColor: colors.brand600 }} testID="accept-form">
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Handshake size={24} color={colors.brand700} />
            <Heading size="xl">Accept this job</Heading>
          </View>
          <Text color="inkSoft">
            Say roughly when you can do it. {capitalise(customer)} gets your estimate straight away. It isn&apos;t an appointment yet:
            afterwards you agree the exact time with {customer} by message or phone, and set it here.
          </Text>
          <Card tone="sand">
            <Text>{priceNote}</Text>
          </Card>
        </View>

        <View ref={focus.at("start")}>
          <View ref={focus.at("end")}>
            <View ref={focus.at("part")}>
              <EstimateFields
                values={values}
                onChange={(next) => {
                  setValues((v) => ({ ...v, ...next }));
                  setErrors(({ start: _s, end: _e, part: _p, ...rest }) => rest);
                }}
                errors={errors}
              />
            </View>
          </View>
        </View>

        <View ref={focus.at("message")}>
          <TextField
            ref={focus.input("message")}
            label={`Message to ${customer}`}
            optional
            hint="Anything they should know: what to have ready, or the price you agreed."
            value={values.message}
            onChangeText={(message) => setValues((v) => ({ ...v, message }))}
            error={errors.message}
            multiline
            maxLength={2000}
            testID="accept-message"
          />
        </View>

        <View ref={focus.at("send")} style={{ gap: 12 }}>
          {error ? <Notice tone="error">{error}</Notice> : null}
          <Button size="lg" icon={Handshake} onPress={() => void accept()} loading={sending} loadingText="Accepting…" fullWidth testID="accept-request">
            Accept with this estimate
          </Button>
        </View>
      </Card>

      <DeclineCard lead={lead} customer={customer} onDeclined={onDeclined} />
    </View>
  );
}

// Turn the request down, with a reason the customer sees. They then choose
// another business.
function DeclineCard({ lead, customer, onDeclined }: { lead: Lead; customer: string; onDeclined: () => void }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function decline() {
    const sure = await confirm({
      title: "Turn down this request?",
      message: `${capitalise(customer)} is told, with your reason, and chooses another business. You won't see it again.`,
      confirmText: "Yes, turn it down",
      cancelText: "Keep it",
      destructive: true,
    });
    if (!sure) return;
    setError(null);
    setSaving(true);
    try {
      await api.declineLead(lead.id, reason.trim());
      onDeclined();
    } catch (e) {
      setError(errorMessage(e));
      setSaving(false);
    }
  }

  if (!open) {
    return (
      <Card style={{ gap: 12 }}>
        <Text color="inkSoft">Can&apos;t take this job? Let {customer} know so they can choose someone else.</Text>
        <Button variant="secondary" icon={CircleX} onPress={() => setOpen(true)} fullWidth testID="decline-open">
          I can&apos;t take it
        </Button>
      </Card>
    );
  }
  return (
    <Card style={{ gap: 12 }} testID="decline-form">
      <Heading size="lg">Turn down this request?</Heading>
      <TextField
        label={`Why? ${capitalise(customer)} sees this`}
        optional
        value={reason}
        onChangeText={setReason}
        maxLength={300}
        multiline
        placeholder="For example: I'm fully booked this week, sorry."
        testID="decline-reason"
      />
      {error ? <Notice tone="error">{error}</Notice> : null}
      <View style={{ gap: 8 }}>
        <Button variant="danger" onPress={() => void decline()} loading={saving} loadingText="Saving…" fullWidth testID="decline-lead">
          Yes, turn it down
        </Button>
        <Button variant="secondary" onPress={() => setOpen(false)} fullWidth>
          Keep it
        </Button>
      </View>
    </Card>
  );
}

// The conversation with the customer, on the business's side.
export function LeadConversation({ lead, customer, onLead }: { lead: Lead; customer: string; onLead: (lead: Lead) => void }) {
  return (
    <Conversation
      messages={lead.messages}
      me="business"
      otherName={capitalise(customer)}
      closed={lead.status === "cancelled"}
      intro={`We let ${customer} know when you write, so they don't miss it.`}
      onSend={async (body) => onLead((await api.sendLeadMessage(lead.id, body)).lead)}
    />
  );
}

export function ReviewCard({ review, customer }: { review: NonNullable<Lead["review"]>; customer: string }) {
  return (
    <Card style={{ gap: 8 }} testID="lead-review">
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Star size={22} color={colors.starEdge} fill={colors.star} />
        <Heading size="lg">{`${capitalise(customer)}'s review`}</Heading>
      </View>
      <Stars value={review.rating} size={24} />
      {review.body ? <Text selectable>“{review.body}”</Text> : null}
      <Text color="inkSoft">It shows on your public page.</Text>
    </Card>
  );
}
