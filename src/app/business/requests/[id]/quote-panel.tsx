"use client";

import { useActionState, useState } from "react";
import { Send } from "lucide-react";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import { Badge, Button, Notice, cardClass } from "@/components/ui";
import { formatDateTime } from "@/lib/jobs";
import { isQuoteType, quotePrice, quoteTypeLabels, quoteTypeOptions } from "@/lib/prices";
import type { FormState } from "@/lib/server/form";
import type { Quote, QuoteType } from "@/lib/types";
import { sendQuote, withdrawMyQuote } from "../../actions";
import { ChoiceCards, ConfirmAction, MoneyInput, useFocusFirstError } from "../../ui";

const priceLabels: Record<QuoteType, string> = {
  fixed: "Price for the job",
  estimate: "Starting price",
  callout: "Call-out fee",
  per_visit: "Price per visit",
  hourly: "Rate per hour",
};

function capitalise(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// The business's quote on an open request: the form to send one, or the
// one already sent with Change and Withdraw.
export function QuotePanel({
  leadId,
  quote,
  initial,
  customer,
  note,
}: {
  leadId: string;
  quote: Quote | null;
  initial: Record<string, string>;
  customer: string;
  note?: string;
}) {
  const sent = quote?.status === "sent";
  const [editing, setEditing] = useState(!sent);
  const [notice, setNotice] = useState<string>();

  if (quote && sent && !editing) {
    return (
      <section className={cardClass()} aria-labelledby="your-quote">
        {notice && <FormMessage ok={notice} />}
        <div className={notice ? "mt-5" : undefined}>
          <Badge tone="peach" icon={<Send aria-hidden />}>
            Quote sent
          </Badge>
        </div>
        <h2 id="your-quote" className="heading-3 mt-3">
          Your quote
        </h2>
        <p className="mt-2 text-[1.75rem] leading-9 font-extrabold tabular-nums">{quotePrice(quote)}</p>
        <p className="text-ink-soft">{quoteTypeLabels[quote.priceType]}</p>
        {quote.available && (
          <p className="mt-4 [overflow-wrap:anywhere]">
            <span className="font-bold">You can come:</span> {quote.available}
          </p>
        )}
        {quote.message && (
          <div className="mt-4 rounded-input bg-sand p-4">
            <p className="font-bold">Your message</p>
            <p className="mt-1 whitespace-pre-line [overflow-wrap:anywhere]">{quote.message}</p>
          </div>
        )}
        <p className="mt-4 text-ink-soft">
          Sent {formatDateTime(quote.createdAt)}. Waiting for {customer} to decide. If {customer} accepts, the job moves to
          Booked with their phone number and address.
        </p>
        <div className="mt-5 flex flex-wrap items-start gap-3">
          <Button
            variant="secondary"
            onClick={() => {
              setNotice(undefined);
              setEditing(true);
            }}
          >
            Change my quote
          </Button>
          <ConfirmAction
            action={withdrawMyQuote}
            fields={{ leadId }}
            label="Withdraw quote"
            question="Withdraw your quote?"
            detail={`${capitalise(customer)} won't be able to accept it any more. You can send a new quote while the request is open.`}
            confirmLabel="Yes, withdraw it"
            cancelLabel="Keep my quote"
          />
        </div>
      </section>
    );
  }

  return (
    <QuoteForm
      leadId={leadId}
      initial={initial}
      customer={customer}
      note={note}
      heading={sent ? "Change your quote" : quote?.status === "withdrawn" ? "Send a new quote" : "Send your quote"}
      intro={
        quote?.status === "withdrawn"
          ? "You withdrew your quote. You can send a new one while the request is open."
          : `${capitalise(customer)} sees your price and message on their request. Their phone number and address are shared with you only if they accept.`
      }
      submitLabel={sent ? "Update quote" : "Send quote"}
      onCancel={sent ? () => setEditing(false) : undefined}
      onSent={(message) => {
        setNotice(message);
        setEditing(false);
      }}
    />
  );
}

function QuoteForm({
  leadId,
  initial,
  customer,
  note,
  heading,
  intro,
  submitLabel,
  onCancel,
  onSent,
}: {
  leadId: string;
  initial: Record<string, string>;
  customer: string;
  note?: string;
  heading: string;
  intro: string;
  submitLabel: string;
  onCancel?: () => void;
  onSent: (message: string) => void;
}) {
  const [state, action] = useActionState(async (previous: FormState, form: FormData) => {
    const result = await sendQuote(previous, form);
    if (result.ok) onSent(result.ok);
    return result;
  }, {});
  const form = useFocusFirstError(state);
  const errors = state.fields ?? {};
  // React clears a form after its action, so refill it with what was sent.
  const values = state.values ?? initial;
  const [priceType, setPriceType] = useState<QuoteType>(isQuoteType(initial.priceType) ? initial.priceType : "fixed");

  return (
    <section className={cardClass()} aria-labelledby="quote-heading">
      <h2 id="quote-heading" className="heading-3">
        {heading}
      </h2>
      <p className="mt-1 max-w-[40em] text-ink-soft">{intro}</p>
      {note && (
        <Notice tone="peach" className="mt-4">
          {note}
        </Notice>
      )}

      <form ref={form} action={action} noValidate className="mt-6 max-w-2xl space-y-7">
        <input type="hidden" name="leadId" value={leadId} />

        <ChoiceCards
          legend="What kind of price is it?"
          name="priceType"
          options={quoteTypeOptions}
          value={priceType}
          onChange={setPriceType}
          error={errors.priceType}
        />

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <Field label={priceLabels[priceType]} hint="In Rand, whole numbers only." error={errors.price}>
            <MoneyInput name="price" required defaultValue={values.price} placeholder="For example: 450" />
          </Field>
          {priceType === "estimate" && (
            <Field label="Top of the range" optional hint="The most it should cost." error={errors.priceMax}>
              <MoneyInput name="priceMax" defaultValue={values.priceMax} placeholder="For example: 900" />
            </Field>
          )}
        </div>

        <Field
          label={`Message to ${customer}`}
          optional
          hint="What's included, how long it takes, and anything they should know."
          error={errors.message}
        >
          <textarea name="message" rows={4} maxLength={2000} defaultValue={values.message} className="input" />
        </Field>

        <Field
          label="When can you come?"
          optional
          hint="For example: Tomorrow 08:00 to 10:00"
          error={errors.available}
        >
          <input
            name="available"
            maxLength={120}
            defaultValue={values.available}
            className="input"
          />
        </Field>

        <div className="space-y-4">
          <FormMessage error={state.error} />
          <div className="flex flex-wrap items-center gap-3">
            <SubmitButton pendingText="Sending…" className="w-full sm:w-auto">
              {submitLabel}
            </SubmitButton>
            {onCancel && (
              <Button variant="secondary" size="lg" onClick={onCancel} className="w-full sm:w-auto">
                Cancel
              </Button>
            )}
          </div>
        </div>
      </form>
    </section>
  );
}
