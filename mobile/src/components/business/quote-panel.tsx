// The business's quote on an open request: the form to send one, or the
// one already sent with Edit and Withdraw. Mirrors the website's
// src/app/business/requests/[id]/quote-panel.tsx.
import { useState } from "react";
import { View } from "react-native";
import { Pencil, Undo2 } from "lucide-react-native";
import type { QuoteInput } from "@shared/api/contract";
import { formatDateTime } from "@shared/jobs";
import { defaultQuoteType, listingPrice, quotePrice, quoteTypeLabels, quoteTypeOptions } from "@shared/prices";
import type { BookingType, Lead, QuoteType } from "@shared/types";
import { Button, Card, Notice, Text, TextField, confirm } from "@/components/ui";
import { api, errorMessage, fieldErrors } from "@/lib/api";
import { colors, radii } from "@/lib/theme";
import type { Errors } from "./business-fields";
import { HintChips, MoneyField } from "./form-bits";

const priceLabels: Record<QuoteType, string> = {
  fixed: "Price for the job",
  estimate: "From",
  callout: "Call-out fee",
  per_visit: "Price per visit",
  hourly: "Rate per hour",
};

type Values = { priceType: QuoteType; price: string; priceMax: string; message: string; available: string };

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
    };
  }
  const listing = lead.listing;
  return {
    priceType: defaultQuoteType(booking, listing?.priceType),
    price: listing?.price != null ? String(listing.price) : "",
    priceMax: "",
    message: "",
    available: "",
  };
}

// The server's checks (readQuoteInput), with its words.
function checkQuote(values: Values): { input: QuoteInput; errors: Errors } {
  const errors: Errors = {};
  const price = values.price ? Number(values.price) : null;
  let priceMax = values.priceType === "estimate" && values.priceMax ? Number(values.priceMax) : null;
  if (price === null || (price < 1 && values.priceType !== "callout")) errors.price = "Add your price in Rand.";
  if (price !== null && priceMax !== null) {
    if (priceMax < price) errors.priceMax = "The top of the range can't be less than the starting price.";
    else if (priceMax === price) priceMax = null;
  }
  return {
    input: {
      priceType: values.priceType,
      price: price ?? 0,
      priceMax,
      message: values.message.trim(),
      available: values.available.trim(),
    },
    errors,
  };
}

export function QuotePanel({
  lead,
  booking,
  customer,
  onLead,
}: {
  lead: Lead;
  booking: BookingType;
  customer: string;
  onLead: (lead: Lead) => void;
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
      confirmText: "Withdraw",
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
      <Card style={{ padding: 20, borderRadius: radii["3xl"], gap: 4 }} testID="your-quote">
        {notice ? (
          <Notice tone="success" style={{ marginBottom: 12 }}>
            {notice}
          </Notice>
        ) : null}
        <Text size="lg" weight="semibold" accessibilityRole="header">
          Your quote
        </Text>
        <Text size="2xl" weight="semibold" style={{ marginTop: 4 }}>
          {quotePrice(quote)}
        </Text>
        <Text size="sm" color="inkSoft">
          {quoteTypeLabels[quote.priceType]}
        </Text>
        {quote.available ? (
          <Text size="sm" style={{ marginTop: 8 }}>
            <Text size="sm" weight="semibold">
              You can come:
            </Text>{" "}
            {quote.available}
          </Text>
        ) : null}
        {quote.message ? (
          <View style={{ marginTop: 8, padding: 16, borderRadius: radii["2xl"], backgroundColor: colors.canvas }}>
            <Text size="sm" selectable>
              {quote.message}
            </Text>
          </View>
        ) : null}
        <Text size="sm" color="inkSoft" style={{ marginTop: 8 }}>
          Sent {formatDateTime(quote.createdAt)}. Waiting for {customer} to decide.
        </Text>
        {error ? (
          <Notice tone="error" style={{ marginTop: 12 }}>
            {error}
          </Notice>
        ) : null}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
          <Button
            size="sm"
            icon={Pencil}
            onPress={() => {
              setNotice(null);
              setError(null);
              setEditing(true);
            }}
            testID="edit-quote"
          >
            Edit quote
          </Button>
          <Button size="sm" variant="secondary" icon={Undo2} onPress={withdraw} loading={withdrawing} testID="withdraw-quote">
            Withdraw
          </Button>
        </View>
      </Card>
    );
  }

  const listing = lead.listing;
  return (
    <QuoteForm
      lead={lead}
      initial={quoteDefaults(lead, booking)}
      customer={customer}
      note={
        listing && listing.price !== null
          ? `${customer} chose “${listing.name}” at ${listingPrice(listing)}. Quote a different price if the job needs it.`
          : undefined
      }
      heading={sent ? "Edit your quote" : quote?.status === "withdrawn" ? "Send a new quote" : "Send a quote"}
      intro={quote?.status === "withdrawn" ? "You withdrew your quote. You can send a new one while the request is open." : undefined}
      submitLabel={sent ? "Update quote" : "Send quote"}
      onCancel={sent ? () => setEditing(false) : undefined}
      onSent={(next) => {
        setNotice("Your quote is sent. The customer sees it on their request page.");
        setEditing(false);
        onLead(next);
      }}
    />
  );
}

function QuoteForm({
  lead,
  initial,
  customer,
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
  note?: string;
  heading: string;
  intro?: string;
  submitLabel: string;
  onCancel?: () => void;
  onSent: (lead: Lead) => void;
}) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const set = <K extends keyof Values>(key: K) => (value: Values[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    // A field's error goes once it changes.
    setErrors(({ [key]: _, ...rest }) => rest);
  };

  async function send() {
    const { input, errors: found } = checkQuote(values);
    setErrors(found);
    if (Object.keys(found).length) {
      setError("Please check the highlighted fields.");
      return;
    }
    setError(null);
    setSending(true);
    try {
      const { lead: next } = await api.sendQuote(lead.id, input);
      onSent(next);
    } catch (e) {
      setError(errorMessage(e));
      setErrors(fieldErrors(e));
    } finally {
      setSending(false);
    }
  }

  return (
    <Card style={{ padding: 20, borderRadius: radii["3xl"], gap: 24 }} testID="quote-form">
      <View style={{ gap: 4 }}>
        <Text size="lg" weight="semibold" accessibilityRole="header">
          {heading}
        </Text>
        {intro ? (
          <Text size="sm" color="inkSoft">
            {intro}
          </Text>
        ) : null}
        {note ? (
          <View
            style={{
              marginTop: 8,
              paddingHorizontal: 16,
              paddingVertical: 12,
              borderRadius: radii["2xl"],
              backgroundColor: colors.brand50,
              borderWidth: 1,
              borderColor: colors.brand100,
            }}
          >
            <Text size="sm">{note}</Text>
          </View>
        ) : null}
      </View>

      <HintChips label="Kind of price" options={quoteTypeOptions} value={values.priceType} onChange={set("priceType")} error={errors.priceType} />

      <MoneyField
        label={priceLabels[values.priceType]}
        value={values.price}
        onChange={set("price")}
        error={errors.price}
        placeholder="450"
        testID="quote-price"
      />
      {values.priceType === "estimate" ? (
        <MoneyField
          label="Up to"
          hint="Optional. The most it should cost."
          value={values.priceMax}
          onChange={set("priceMax")}
          error={errors.priceMax}
          placeholder="900"
          testID="quote-price-max"
        />
      ) : null}

      <TextField
        label={`Message to ${customer}`}
        hint="What's included, how long it takes, and anything they should know."
        value={values.message}
        onChangeText={set("message")}
        error={errors.message}
        multiline
        maxLength={2000}
        testID="quote-message"
      />

      <TextField
        label="When can you come?"
        hint="Optional."
        placeholder="For example: Tomorrow 08:00 to 10:00"
        value={values.available}
        onChangeText={set("available")}
        error={errors.available}
        maxLength={120}
        testID="quote-available"
      />

      <View style={{ gap: 12 }}>
        {error ? <Notice tone="error">{error}</Notice> : null}
        <Button variant="brand" onPress={send} loading={sending} loadingText="Sending…" fullWidth testID="send-quote">
          {submitLabel}
        </Button>
        {onCancel ? (
          <Button variant="ghost" onPress={onCancel} fullWidth>
            Cancel
          </Button>
        ) : null}
      </View>
    </Card>
  );
}
