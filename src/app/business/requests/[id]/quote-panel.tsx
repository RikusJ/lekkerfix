"use client";

import { useActionState, useState } from "react";
import { CalendarClock, Send } from "lucide-react";
import { AppointmentFields } from "@/components/appointment-fields";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import { Badge, Button, Notice, cardClass } from "@/components/ui";
import { appointmentText } from "@/lib/appointments";
import { formatDateTime } from "@/lib/jobs";
import { isQuoteType, quotePrice, quoteTypeLabels, quoteTypeOptions } from "@/lib/prices";
import type { FormState } from "@/lib/server/form";
import type { Quote, QuoteType } from "@/lib/types";
import { declineRequest, sendQuote, withdrawMyQuote } from "../../actions";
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
  direct = false,
}: {
  leadId: string;
  quote: Quote | null;
  initial: Record<string, string>;
  customer: string;
  note?: string;
  // The customer asked this business only: it can also turn the request down.
  direct?: boolean;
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
        {quote.startsAt ? (
          <p className="mt-4 flex items-start gap-2 font-semibold">
            <CalendarClock className="mt-0.5 size-6 shrink-0 text-brand-700" aria-hidden />
            <span>You offered to come {lowerFirst(appointmentText(quote.startsAt, quote.hours))}</span>
          </p>
        ) : (
          quote.available && (
            <p className="mt-4 [overflow-wrap:anywhere]">
              <span className="font-bold">You can come:</span> {quote.available}
            </p>
          )
        )}
        {quote.message && (
          <div className="mt-4 rounded-input bg-sand p-4">
            <p className="font-bold">Your message</p>
            <p className="mt-1 whitespace-pre-line [overflow-wrap:anywhere]">{quote.message}</p>
          </div>
        )}
        <p className="mt-4 text-ink-soft">
          Sent {formatDateTime(quote.createdAt)}. Waiting for {customer} to decide. If {customer} accepts, the appointment
          is confirmed at that time, and you get their phone number and address.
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

  const accepting = direct && !quote;
  return (
    <div className="space-y-4">
      <QuoteForm
        leadId={leadId}
        initial={initial}
        customer={customer}
        note={note}
        heading={
          sent
            ? "Change your quote"
            : quote?.status === "withdrawn"
              ? "Send a new quote"
              : accepting
                ? "Accept this booking"
                : "Send your quote"
        }
        intro={
          quote?.status === "withdrawn"
            ? "You withdrew your quote. You can send a new one while the request is open."
            : accepting
              ? `Choose the day and time you can come, and check the price. ${capitalise(customer)} then confirms, and you get their phone number and address.`
              : `Give your price and the day and time you can come. If ${customer} accepts, that time is confirmed and you get their phone number and address.`
        }
        submitLabel={sent ? "Update quote" : accepting ? "Accept and send the time" : "Send quote"}
        onCancel={sent ? () => setEditing(false) : undefined}
        onSent={(message) => {
          setNotice(message);
          setEditing(false);
        }}
      />
      {direct && (
        <section className={cardClass({ padding: "sm" })} aria-label="Can't take it">
          <p className="mb-3 text-ink-soft">
            Can&apos;t take this job? Let {customer} know, and we&apos;ll send the request to other businesses nearby.
          </p>
          <ConfirmAction
            action={declineRequest}
            fields={{ leadId }}
            label="I can't take this job"
            question="Turn down this request?"
            detail={`${capitalise(customer)} is told you can't take it, and the request goes to other businesses near them. You won't see it again.`}
            confirmLabel="Yes, turn it down"
            cancelLabel="Keep it"
          />
        </section>
      )}
    </div>
  );
}

function lowerFirst(text: string) {
  return /^(Today|Tomorrow)/.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : `on ${text}`;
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

        <fieldset className="space-y-3">
          <legend className="font-bold">When can you come?</legend>
          <p className="text-ink-soft">
            {capitalise(customer)} sees this time on your quote. When they accept, it&apos;s the confirmed appointment.
          </p>
          <AppointmentFields values={values} errors={errors} withHours />
        </fieldset>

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
