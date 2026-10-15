"use client";

import { useActionState, useState } from "react";
import { Pencil, Undo2 } from "lucide-react";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import { formatDateTime } from "@/lib/jobs";
import { isQuoteType, quotePrice, quoteTypeLabels, quoteTypeOptions } from "@/lib/prices";
import type { FormState } from "@/lib/server/form";
import type { Quote, QuoteType } from "@/lib/types";
import { sendQuote, withdrawMyQuote } from "../../actions";
import { buttonTones, smallButton } from "../../styles";
import { ActionButton, ChoiceCards, MoneyInput } from "../../ui";

const priceLabels: Record<QuoteType, string> = {
  fixed: "Price for the job",
  estimate: "From",
  callout: "Call-out fee",
  per_visit: "Price per visit",
  hourly: "Rate per hour",
};

// The business's quote on an open request: the form to send one, or the
// one already sent with Edit and Withdraw.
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
      <section className="rounded-3xl bg-white p-5 ring-1 ring-line sm:p-6" aria-labelledby="your-quote">
        {notice && (
          <div className="mb-4">
            <FormMessage ok={notice} />
          </div>
        )}
        <h2 id="your-quote" className="text-lg font-semibold">
          Your quote
        </h2>
        <p className="mt-2 text-2xl font-semibold">{quotePrice(quote)}</p>
        <p className="text-sm text-ink-soft">{quoteTypeLabels[quote.priceType]}</p>
        {quote.available && (
          <p className="mt-3 text-sm [overflow-wrap:anywhere]">
            <span className="font-semibold">You can come:</span> {quote.available}
          </p>
        )}
        {quote.message && (
          <p className="mt-3 whitespace-pre-line rounded-2xl bg-canvas p-4 text-sm [overflow-wrap:anywhere]">
            {quote.message}
          </p>
        )}
        <p className="mt-3 text-sm text-ink-soft">
          Sent {formatDateTime(quote.createdAt)}. Waiting for {customer} to decide.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setNotice(undefined);
              setEditing(true);
            }}
            className={`${smallButton} ${buttonTones.dark}`}
          >
            <Pencil /> Edit quote
          </button>
          <form action={withdrawMyQuote}>
            <input type="hidden" name="leadId" value={leadId} />
            <ActionButton icon={<Undo2 />}>Withdraw</ActionButton>
          </form>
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
      heading={sent ? "Edit your quote" : quote?.status === "withdrawn" ? "Send a new quote" : "Send a quote"}
      intro={
        quote?.status === "withdrawn"
          ? "You withdrew your quote. You can send a new one while the request is open."
          : undefined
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
  intro?: string;
  submitLabel: string;
  onCancel?: () => void;
  onSent: (message: string) => void;
}) {
  const [state, action] = useActionState(async (previous: FormState, form: FormData) => {
    const result = await sendQuote(previous, form);
    if (result.ok) onSent(result.ok);
    return result;
  }, {});
  const errors = state.fields ?? {};
  // React clears a form after its action, so refill it with what was sent.
  const values = state.values ?? initial;
  const [priceType, setPriceType] = useState<QuoteType>(isQuoteType(initial.priceType) ? initial.priceType : "fixed");

  return (
    <section className="rounded-3xl bg-white p-5 ring-1 ring-line sm:p-6" aria-labelledby="quote-heading">
      <h2 id="quote-heading" className="text-lg font-semibold">
        {heading}
      </h2>
      {intro && <p className="mt-1 text-sm text-ink-soft">{intro}</p>}
      {note && <p className="mt-3 rounded-2xl bg-brand-50 px-4 py-3 text-sm ring-1 ring-brand-100">{note}</p>}

      <form action={action} className="mt-5 space-y-6">
        <input type="hidden" name="leadId" value={leadId} />

        <ChoiceCards
          legend="Kind of price"
          name="priceType"
          options={quoteTypeOptions}
          value={priceType}
          onChange={setPriceType}
          error={errors.priceType}
        />

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label={priceLabels[priceType]} hint="In Rand, whole numbers only." error={errors.price}>
            <MoneyInput name="price" required defaultValue={values.price} placeholder="450" />
          </Field>
          {priceType === "estimate" && (
            <Field label="Up to" hint="Optional. The most it should cost." error={errors.priceMax}>
              <MoneyInput name="priceMax" defaultValue={values.priceMax} placeholder="900" />
            </Field>
          )}
        </div>

        <Field
          label={`Message to ${customer}`}
          hint="What's included, how long it takes, and anything they should know."
          error={errors.message}
        >
          <textarea name="message" rows={4} maxLength={2000} defaultValue={values.message} className="input" />
        </Field>

        <Field label="When can you come?" hint="Optional." error={errors.available}>
          <input
            name="available"
            maxLength={120}
            placeholder="For example: Tomorrow 08:00 to 10:00"
            defaultValue={values.available}
            className="input"
          />
        </Field>

        <div className="space-y-3">
          <FormMessage error={state.error} />
          <div className="flex flex-wrap items-center gap-3">
            <SubmitButton tone="brand" pendingText="Sending…">
              {submitLabel}
            </SubmitButton>
            {onCancel && (
              <button type="button" onClick={onCancel} className="rounded-full px-5 py-3 font-semibold text-ink-soft hover:text-ink">
                Cancel
              </button>
            )}
          </div>
        </div>
      </form>
    </section>
  );
}
