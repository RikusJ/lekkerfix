"use client";

import { useActionState, useState } from "react";
import { CalendarClock, CircleX } from "lucide-react";
import { AppointmentFields } from "@/components/appointment-fields";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import { Button } from "@/components/ui";
import type { FormState } from "@/lib/server/form";
import { askNewTime, cancelAppointment } from "../../actions";
import { useFocusFirstError } from "../../ui";

// Ask the customer for a new time, or cancel the appointment with a reason.
// Each opens its own small form, so the page stays calm until it's needed.
export function BookingActions({ leadId, customer, moving }: { leadId: string; customer: string; moving: boolean }) {
  const [open, setOpen] = useState<"move" | "cancel" | null>(null);
  return (
    <div className="space-y-4">
      {open === "move" ? (
        <MoveForm leadId={leadId} customer={customer} onClose={() => setOpen(null)} />
      ) : open === "cancel" ? (
        <CancelForm leadId={leadId} customer={customer} onClose={() => setOpen(null)} />
      ) : (
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" iconStart={<CalendarClock aria-hidden />} onClick={() => setOpen("move")}>
            {moving ? "Ask for a different time" : "Ask for a new time"}
          </Button>
          <Button variant="tertiary" iconStart={<CircleX aria-hidden />} onClick={() => setOpen("cancel")}>
            Cancel appointment
          </Button>
        </div>
      )}
    </div>
  );
}

function MoveForm({ leadId, customer, onClose }: { leadId: string; customer: string; onClose: () => void }) {
  const [state, action] = useActionState(askNewTime, {} as FormState);
  const form = useFocusFirstError(state);
  const errors = state.fields ?? {};
  const values = state.values ?? {};
  if (state.ok) {
    return (
      <div className="space-y-3">
        <FormMessage ok={state.ok} />
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      </div>
    );
  }
  return (
    <form ref={form} action={action} noValidate className="space-y-5 rounded-input bg-sand p-4 sm:p-5">
      <input type="hidden" name="leadId" value={leadId} />
      <div>
        <h3 className="heading-3">Ask for a new time</h3>
        <p className="mt-1 text-ink-soft">
          {customer} is asked to accept it. Until they do, the time you agreed stays.
        </p>
      </div>
      <AppointmentFields values={values} errors={errors} dayLabel="New day" timeLabel="New start time" />
      <Field label={`Message to ${customer}`} optional hint="For example: My van broke down, sorry." error={errors.note}>
        <input name="note" maxLength={300} defaultValue={values.note} className="input" />
      </Field>
      <FormMessage error={state.error} />
      <div className="flex flex-wrap gap-3">
        <SubmitButton size="md" pendingText="Sending…">
          Send the new time
        </SubmitButton>
        <Button variant="secondary" onClick={onClose}>
          Never mind
        </Button>
      </div>
    </form>
  );
}

function CancelForm({ leadId, customer, onClose }: { leadId: string; customer: string; onClose: () => void }) {
  const [state, action] = useActionState(cancelAppointment, {} as FormState);
  const form = useFocusFirstError(state);
  const errors = state.fields ?? {};
  const values = state.values ?? {};
  return (
    <form ref={form} action={action} noValidate className="space-y-5 rounded-input bg-alarm-tint p-4 text-alarm-ink sm:p-5">
      <input type="hidden" name="leadId" value={leadId} />
      <div>
        <h3 className="heading-3">Cancel this appointment?</h3>
        <p className="mt-1">
          {customer} is told straight away. Only cancel if you really can&apos;t come; asking for a new time is often better.
        </p>
      </div>
      <Field label={`Why? ${customer} sees this`} error={errors.reason}>
        <textarea name="reason" rows={2} maxLength={300} defaultValue={values.reason} className="input" />
      </Field>
      <FormMessage error={state.error} />
      <div className="flex flex-wrap gap-3">
        <SubmitButton size="md" tone="danger" pendingText="Cancelling…">
          Yes, cancel it
        </SubmitButton>
        <Button variant="secondary" onClick={onClose}>
          Keep the appointment
        </Button>
      </div>
    </form>
  );
}
