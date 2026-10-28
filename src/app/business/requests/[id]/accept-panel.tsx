"use client";

import { useActionState, useState } from "react";
import { CalendarCheck, CircleX } from "lucide-react";
import { AppointmentFields } from "@/components/appointment-fields";
import { Conversation } from "@/components/conversation";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import { Button, cardClass } from "@/components/ui";
import type { FormState } from "@/lib/server/form";
import type { Message } from "@/lib/types";
import { acceptRequest, declineRequest, sendBusinessMessage } from "../../actions";
import { useFocusFirstError } from "../../ui";

function capitalise(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// A request waiting for this business: accept it with a day and time, or
// turn it down with a reason the customer sees.
export function AcceptPanel({
  leadId,
  customer,
  initial,
  priceNote,
}: {
  leadId: string;
  customer: string;
  initial: Record<string, string>;
  priceNote: string;
}) {
  const [state, action] = useActionState(acceptRequest, {});
  const form = useFocusFirstError(state);
  const errors = state.fields ?? {};
  // React clears a form after its action, so refill it with what was sent.
  const values = state.values ?? initial;
  const [declining, setDeclining] = useState(false);

  return (
    <div className="space-y-4">
      <section className={cardClass({ className: "border-2 border-brand-600" })} aria-labelledby="accept-heading">
        <h2 id="accept-heading" className="heading-3 flex items-center gap-2">
          <CalendarCheck className="size-6 text-brand-700" aria-hidden />
          Accept this job
        </h2>
        <p className="mt-1 max-w-[40em] text-ink-soft">
          Choose the day and time you&apos;ll come. {capitalise(customer)} is told straight away, and it goes in your
          schedule. Not sure yet? Call or message {customer} first.
        </p>
        <p className="mt-3 max-w-[40em] rounded-input bg-sand p-4">{priceNote}</p>

        <form ref={form} action={action} noValidate className="mt-6 max-w-2xl space-y-6">
          <input type="hidden" name="leadId" value={leadId} />
          <AppointmentFields values={values} errors={errors} withHours />
          <Field
            label={`Message to ${customer}`}
            optional
            hint="Anything they should know: what to have ready, or the price you agreed."
            error={errors.message}
          >
            <textarea name="message" rows={3} maxLength={2000} defaultValue={values.message} className="input" />
          </Field>
          <FormMessage error={state.error} ok={state.ok} />
          <SubmitButton pendingText="Accepting…" className="w-full sm:w-auto" data-testid="accept-request">
            Accept and send the time
          </SubmitButton>
        </form>
      </section>

      <section className={cardClass({ padding: "sm" })} aria-label="Can't take it">
        {declining ? (
          <DeclineForm leadId={leadId} customer={customer} onCancel={() => setDeclining(false)} />
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-ink-soft sm:flex-1">Can&apos;t take this job? Let {customer} know so they can choose someone else.</p>
            <Button variant="secondary" iconStart={<CircleX />} onClick={() => setDeclining(true)} data-testid="decline-open">
              I can&apos;t take it
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}

function DeclineForm({ leadId, customer, onCancel }: { leadId: string; customer: string; onCancel: () => void }) {
  const [state, action] = useActionState(declineRequest, {} as FormState);
  return (
    <form action={action} noValidate className="space-y-4">
      <input type="hidden" name="leadId" value={leadId} />
      <h3 className="heading-3">Turn down this request?</h3>
      <p className="text-ink-soft">
        {capitalise(customer)} is told, with your reason, and chooses another business. You won&apos;t see it again.
      </p>
      <Field label={`Why? ${capitalise(customer)} sees this`} optional>
        <textarea
          name="reason"
          rows={2}
          maxLength={300}
          className="input"
          placeholder="For example: I'm fully booked this week, sorry."
        />
      </Field>
      <FormMessage error={state.error} />
      <div className="flex flex-wrap gap-3">
        <SubmitButton tone="danger" size="md" pendingText="Saving…" data-testid="decline-request">
          Yes, turn it down
        </SubmitButton>
        <Button variant="secondary" onClick={onCancel}>
          Keep it
        </Button>
      </div>
    </form>
  );
}

// The conversation with the customer, on the business's side.
export function LeadConversation({
  leadId,
  customer,
  messages,
  closed,
}: {
  leadId: string;
  customer: string;
  messages: Message[];
  closed: boolean;
}) {
  return (
    <Conversation
      messages={messages}
      me="business"
      otherName={customer}
      closed={closed}
      intro={`We email ${customer} when you write, so they don't miss it.`}
      onSend={(body) => sendBusinessMessage(leadId, body)}
    />
  );
}
