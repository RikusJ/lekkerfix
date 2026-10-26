// The business's quote on an open request: the form to send one, or the
// one already sent with Edit and Withdraw. Mirrors the website's
// src/app/business/requests/[id]/quote-panel.tsx.
import { useState, type RefObject } from "react";
import { View, type ScrollViewInstance } from "react-native";
import { CalendarClock, Pencil, Send, Undo2, UserX } from "lucide-react-native";
import type { QuoteInput } from "@shared/api/contract";
import { appointmentText, checkAppointment, hourOptions, localDay, localTime } from "@shared/appointments";
import { formatDateTime } from "@shared/jobs";
import { defaultQuoteType, listingPrice, quotePrice, quoteTypeLabels, quoteTypeOptions } from "@shared/prices";
import type { BookingType, Lead, QuoteType } from "@shared/types";
import { Button, Card, Heading, Notice, Text, TextField, confirm } from "@/components/ui";
import { api, errorMessage, fieldErrors } from "@/lib/api";
import type { Errors } from "./business-fields";
import { HintChips, MoneyField, problemsText, useFormFocus } from "./form-bits";
import { AppointmentFields } from "../appointments/appointment-fields";

const priceLabels: Record<QuoteType, string> = {
  fixed: "Price for the job",
  estimate: "From",
  callout: "Call-out fee",
  per_visit: "Price per visit",
  hourly: "Rate per hour",
};

// The fields in the order they appear, for moving to the first problem.
const fieldOrder = ["priceType", "price", "priceMax", "date", "time", "message"];

type Values = {
  priceType: QuoteType;
  price: string;
  priceMax: string;
  message: string;
  available: string;
  date: string;
  time: string;
  hours: string;
};

// The form starts from the quote already sent, or from the listing the
// customer picked.
function quoteDefaults(lead: Lead, booking: BookingType): Values {
  const quote = lead.myQuote;
  if (quote) {
    return {
      priceType: quote.priceType,
      price: String(quote.price),
      priceMax: quote.priceMax === null ? "" : String(quote.priceMax),
      message: quote.message,
      available: quote.available,
      date: quote.startsAt ? localDay(quote.startsAt) : "",
      time: quote.startsAt ? localTime(quote.startsAt) : "",
      hours: quote.hours === null ? "" : String(quote.hours),
    };
  }
  const listing = lead.listing;
  return {
    priceType: defaultQuoteType(booking, listing?.priceType),
    price: listing?.price != null ? String(listing.price) : "",
    priceMax: "",
    message: "",
    available: "",
    // The day the customer asked for, when they picked one.
    date: lead.visit?.date ?? "",
    time: "",
    hours: lead.visit && hourOptions.includes(lead.visit.hours) ? String(lead.visit.hours) : "",
  };
}

// The server's checks (readQuoteInput), with words that say what to do.
function checkQuote(values: Values): { input: QuoteInput; errors: Errors } {
  const errors: Errors = {};
  const price = values.price ? Number(values.price) : null;
  let priceMax = values.priceType === "estimate" && values.priceMax ? Number(values.priceMax) : null;
  if (price === null || (price < 1 && values.priceType !== "callout")) errors.price = "Add your price in Rand, like 450.";
  if (price !== null && priceMax !== null) {
    if (priceMax < price) errors.priceMax = "Make this the same as the starting price or more, or leave it empty.";
    else if (priceMax === price) priceMax = null;
  }
  const time = checkAppointment(values.date, values.time);
  if (!("iso" in time)) Object.assign(errors, time);
  return {
    input: {
      priceType: values.priceType,
      price: price ?? 0,
      priceMax,
      message: values.message.trim(),
      available: values.available.trim(),
      date: values.date,
      time: values.time,
      hours: values.hours ? Number(values.hours) : null,
    },
    errors,
  };
}

export function QuotePanel({
  lead,
  booking,
  customer,
  onLead,
  onDeclined,
  scrollRef,
}: {
  lead: Lead;
  booking: BookingType;
  customer: string;
  onLead: (lead: Lead) => void;
  // After turning down a direct request, which then no longer shows.
  onDeclined?: () => void;
  // The screen's scroll view, to move to a field with a problem.
  scrollRef?: RefObject<ScrollViewInstance | null>;
}) {
  const quote = lead.myQuote;
  const sent = quote?.status === "sent";
  const [editing, setEditing] = useState(!sent);
  const [notice, setNotice] = useState<string | null>(null);
  const [withdrawing, setWithdrawing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function withdraw() {
    const sure = await confirm({
      title: "Withdraw your quote?",
      message: `${customer} won't be able to accept it. You can send a new one while the request is open.`,
      confirmText: "Withdraw quote",
      cancelText: "Keep it",
      destructive: true,
    });
    if (!sure) return;
    setError(null);
    setWithdrawing(true);
    try {
      const { lead: next } = await api.withdrawQuote(lead.id);
      setNotice(null);
      setEditing(true);
      onLead(next);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setWithdrawing(false);
    }
  }

  if (quote && sent && !editing) {
    return (
      <Card panel style={{ gap: 12 }} testID="your-quote">
        {notice ? <Notice tone="success">{notice}</Notice> : null}
        <Heading size="xl">Your quote</Heading>
        <View>
          <Text size="3xl" weight="bold" tabular>
            {quotePrice(quote)}
          </Text>
          <Text color="inkSoft">{quoteTypeLabels[quote.priceType]}</Text>
        </View>
        {quote.startsAt ? (
          <Notice tone="success" icon={CalendarClock}>
            You offered: {appointmentText(quote.startsAt, quote.hours)}
          </Notice>
        ) : quote.available ? (
          <Text>
            <Text weight="bold">You can come:</Text> {quote.available}
          </Text>
        ) : null}
        {quote.message ? (
          <Card tone="sand">
            <Text selectable>{quote.message}</Text>
          </Card>
        ) : null}
        <Text color="inkSoft">
          Sent {formatDateTime(quote.createdAt)}. Waiting for {customer} to decide. If they accept, that time is confirmed.
          You can change your quote or take it back until then.
        </Text>
        {error ? <Notice tone="error">{error}</Notice> : null}
        <View style={{ gap: 8 }}>
          <Button
            variant="secondary"
            icon={Pencil}
            onPress={() => {
              setNotice(null);
              setError(null);
              setEditing(true);
            }}
            fullWidth
            testID="edit-quote"
          >
            Edit quote
          </Button>
          <Button
            variant="secondary"
            icon={Undo2}
            onPress={withdraw}
            loading={withdrawing}
            loadingText="Withdrawing…"
            fullWidth
            testID="withdraw-quote"
          >
            Withdraw
          </Button>
        </View>
      </Card>
    );
  }

  const listing = lead.listing;
  const accepting = lead.direct && !quote;
  return (
    <View style={{ gap: 16 }}>
      <QuoteForm
        lead={lead}
        initial={quoteDefaults(lead, booking)}
        customer={customer}
        scrollRef={scrollRef}
        note={
          listing && listing.price !== null
            ? `${customer} chose “${listing.name}” at ${listingPrice(listing)}. Quote a different price if the job needs it.`
            : undefined
        }
        heading={
          sent ? "Edit your quote" : quote?.status === "withdrawn" ? "Send a new quote" : accepting ? "Accept this booking" : "Send a quote"
        }
        intro={
          quote?.status === "withdrawn"
            ? "You withdrew your quote. You can send a new one while the request is open."
            : sent
              ? `Change anything and send it again. ${customer} sees the new quote straight away.`
              : accepting
                ? `Choose the day and time you can come, and check the price. ${customer} then confirms, and you get their number and address.`
                : `Tell ${customer} your price and when you can come. If they accept, that time is confirmed.`
        }
        submitLabel={sent ? "Update quote" : accepting ? "Accept and send the time" : "Send quote"}
        onCancel={sent ? () => setEditing(false) : undefined}
        onSent={(next) => {
          setNotice("Your quote is sent. The customer sees it on their request page.");
          setEditing(false);
          onLead(next);
        }}
      />
      {lead.direct && !sent ? <DeclineCard lead={lead} customer={customer} onDeclined={onDeclined} /> : null}
    </View>
  );
}

// For a request asked of this business directly: turn it down, so it goes
// to other businesses nearby.
function DeclineCard({ lead, customer, onDeclined }: { lead: Lead; customer: string; onDeclined?: () => void }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function decline() {
    const sure = await confirm({
      title: "Turn down this request?",
      message: `${customer} is told you can't take it, and the request goes to other businesses near them. You won't see it again.`,
      confirmText: "Turn it down",
      cancelText: "Keep it",
      destructive: true,
    });
    if (!sure) return;
    setError(null);
    setSaving(true);
    try {
      await api.declineLead(lead.id);
      onDeclined?.();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }
  return (
    <Card style={{ gap: 12 }}>
      <Text color="inkSoft">Can&apos;t take this job? Let {customer} know, and we&apos;ll send it to other businesses nearby.</Text>
      {error ? <Notice tone="error">{error}</Notice> : null}
      <Button variant="secondary" icon={UserX} onPress={decline} loading={saving} loadingText="Saving…" fullWidth testID="decline-lead">
        I can&apos;t take this job
      </Button>
    </Card>
  );
}

function QuoteForm({
  lead,
  initial,
  customer,
  scrollRef,
  note,
  heading,
  intro,
  submitLabel,
  onCancel,
  onSent,
}: {
  lead: Lead;
  initial: Values;
  customer: string;
  scrollRef?: RefObject<ScrollViewInstance | null>;
  note?: string;
  heading: string;
  intro: string;
  submitLabel: string;
  onCancel?: () => void;
  onSent: (lead: Lead) => void;
}) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const focus = useFormFocus(scrollRef);
  const set = <K extends keyof Values>(key: K) => (value: Values[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    // A field's error goes once it changes.
    setErrors(({ [key]: _, ...rest }) => rest);
  };

  async function send() {
    const { input, errors: found } = checkQuote(values);
    setErrors(found);
    if (focus.first(found, fieldOrder)) {
      setError(problemsText(found));
      return;
    }
    setError(null);
    setSending(true);
    try {
      const { lead: next } = await api.sendQuote(lead.id, input);
      onSent(next);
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
    <Card panel style={{ gap: 24 }} testID="quote-form">
      <View style={{ gap: 8 }}>
        <Heading size="xl">{heading}</Heading>
        <Text color="inkSoft">{intro}</Text>
        {note ? <Notice tone="peach" icon={Send}>{note}</Notice> : null}
      </View>

      <View ref={focus.at("priceType")}>
        <HintChips label="Kind of price" options={quoteTypeOptions} value={values.priceType} onChange={set("priceType")} error={errors.priceType} />
      </View>

      <View ref={focus.at("price")}>
        <MoneyField
          inputRef={focus.input("price")}
          label={priceLabels[values.priceType]}
          value={values.price}
          onChange={set("price")}
          error={errors.price}
          testID="quote-price"
        />
      </View>
      {values.priceType === "estimate" ? (
        <View ref={focus.at("priceMax")}>
          <MoneyField
            inputRef={focus.input("priceMax")}
            label="Up to"
            optional
            hint="The most it should cost, in Rand."
            value={values.priceMax}
            onChange={set("priceMax")}
            error={errors.priceMax}
            testID="quote-price-max"
          />
        </View>
      ) : null}

      <View ref={focus.at("message")}>
        <TextField
          ref={focus.input("message")}
          label={`Message to ${customer}`}
          optional
          hint="What's included, how long it takes, and anything they should know."
          placeholder="For example: Price includes parts and a 6-month guarantee."
          value={values.message}
          onChangeText={set("message")}
          error={errors.message}
          multiline
          maxLength={2000}
          testID="quote-message"
        />
      </View>

      <View ref={focus.at("date")} style={{ gap: 8 }}>
        <Heading size="lg">When can you come?</Heading>
        <Text color="inkSoft">{customer} sees this time on your quote. When they accept, it&apos;s the confirmed appointment.</Text>
        <View ref={focus.at("time")}>
          <AppointmentFields
            values={values}
            onChange={(next) => {
              setValues((v) => ({ ...v, ...next }));
              setErrors(({ date: _d, time: _t, ...rest }) => rest);
            }}
            errors={errors}
            withHours
          />
        </View>
      </View>

      <View ref={focus.at("send")} style={{ gap: 12 }}>
        {error ? <Notice tone="error">{error}</Notice> : null}
        <Button size="lg" onPress={send} loading={sending} loadingText="Sending…" fullWidth testID="send-quote">
          {submitLabel}
        </Button>
        {onCancel ? (
          <Button variant="ghost" onPress={onCancel} fullWidth testID="cancel-edit-quote">
            Cancel, keep my quote as it is
          </Button>
        ) : null}
      </View>
    </Card>
  );
}
