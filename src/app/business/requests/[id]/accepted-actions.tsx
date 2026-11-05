"use client";

import { useActionState, useState } from "react";
import { CalendarCheck, CalendarRange, Undo2 } from "lucide-react";
import { AppointmentFields } from "@/components/appointment-fields";
import { EstimateFields } from "@/components/estimate-fields";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import { Button } from "@/components/ui";
import { handBackReasons } from "@/lib/jobs";
import type { FormState } from "@/lib/server/form";
import { changeEstimate, handBackRequest, setRequestAppointment } from "../../actions";
import { useFocusFirstError } from "../../ui";

// An accepted job with no appointment yet. The main step is setting the
// appointment once the exact time is agreed with the customer. The estimate
// can change, and a business that can't do the job after all hands it back.
export function AcceptedActions({
  leadId,
  customer,
  estimate,
  appointmentDefaults,
}: {
  leadId: string;
  customer: string;
  estimate: { start: string; end: string; part: string };
  appointmentDefaults: { date: string; hours: string };
}) {
  const [open, setOpen] = useState<"appointment" | "estimate" | "hand-back" | null>(null);
  const close = () => setOpen(null);

  if (open === "appointment") {
    return <AppointmentForm leadId={leadId} customer={customer} defaults={appointmentDefaults} onClose={close} />;
  }
  if (open === "estimate") return <EstimateForm leadId={leadId} customer={customer} estimate={estimate} onClose={close} />;
  if (open === "hand-back") return <HandBackForm leadId={leadId} customer={customer} onClose={close} />;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <Button iconStart={<CalendarCheck aria-hidden />} onClick={() => setOpen("appointment")} data-testid="set-appointment-open">
          Set the appointment
        </Button>
        <Button variant="secondary" iconStart={<CalendarRange aria-hidden />} onClick={() => setOpen("estimate")} data-testid="change-estimate-open">
          Change the estimate
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line pt-4">
        <p className="text-ink-soft">Can&apos;t do this job after all?</p>
        <Button variant="tertiary" iconStart={<Undo2 aria-hidden />} onClick={() => setOpen("hand-back")} data-testid="hand-back-open">
          Hand it back
        </Button>
      </div>
    </div>
  );
}

function AppointmentForm({
  leadId,
  customer,
  defaults,
  onClose,
}: {
  leadId: string;
  customer: string;
  defaults: { date: string; hours: string };
  onClose: () => void;
}) {
  const [state, action] = useActionState(setRequestAppointment, {} as FormState);
  const form = useFocusFirstError(state);
  const errors = state.fields ?? {};
  const values = state.values ?? { ...defaults, time: "", message: "" };
  return (
    <form ref={form} action={action} noValidate className="space-y-5 rounded-input bg-leaf-tint p-4 sm:p-5">
      <input type="hidden" name="leadId" value={leadId} />
      <div>
        <h3 className="heading-3">Set the appointment</h3>
        <p className="mt-1">
          Only once you and {customer} have agreed the exact day and time, by message or phone. {customer} is told, and it
          goes in your schedule with a reminder the day before.
        </p>
      </div>
      <AppointmentFields values={values} errors={errors} withHours />
      <Field label={`Message to ${customer}`} optional hint="Anything they should know before you come." error={errors.message}>
        <textarea name="message" rows={2} maxLength={2000} defaultValue={values.message} className="input" />
      </Field>
      <FormMessage error={state.error} />
      <div className="flex flex-wrap gap-3">
        <SubmitButton size="md" pendingText="Saving…" data-testid="set-appointment">
          Confirm the appointment
        </SubmitButton>
        <Button variant="secondary" onClick={onClose}>
          Never mind
        </Button>
      </div>
    </form>
  );
}

function EstimateForm({
  leadId,
  customer,
  estimate,
  onClose,
}: {
  leadId: string;
  customer: string;
  estimate: { start: string; end: string; part: string };
  onClose: () => void;
}) {
  const [state, action] = useActionState(changeEstimate, {} as FormState);
  const form = useFocusFirstError(state);
  const errors = state.fields ?? {};
  const values = state.values ?? { ...estimate, message: "" };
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
        <h3 className="heading-3">Change the estimate</h3>
        <p className="mt-1 text-ink-soft">{customer} is told the new estimate. It&apos;s still not an appointment.</p>
      </div>
      <EstimateFields values={values} errors={errors} />
      <Field label={`Message to ${customer}`} optional hint="For example: The part only arrives on Thursday." error={errors.message}>
        <textarea name="message" rows={2} maxLength={2000} defaultValue={values.message} className="input" />
      </Field>
      <FormMessage error={state.error} />
      <div className="flex flex-wrap gap-3">
        <SubmitButton size="md" pendingText="Saving…" data-testid="change-estimate">
          Save the estimate
        </SubmitButton>
        <Button variant="secondary" onClick={onClose}>
          Never mind
        </Button>
      </div>
    </form>
  );
}

function HandBackForm({ leadId, customer, onClose }: { leadId: string; customer: string; onClose: () => void }) {
  const [state, action] = useActionState(handBackRequest, {} as FormState);
  const form = useFocusFirstError(state);
  const errors = state.fields ?? {};
  const values = state.values ?? {};
  const [reason, setReason] = useState(values.reason ?? "");
  return (
    <form ref={form} action={action} noValidate className="space-y-5 rounded-input bg-alarm-tint p-4 text-alarm-ink sm:p-5">
      <input type="hidden" name="leadId" value={leadId} />
      <div>
        <h3 className="heading-3">Hand this job back?</h3>
        <p className="mt-1">
          {customer} is told, with your reason, and can choose another business. You won&apos;t see the request again.
        </p>
      </div>
      <fieldset aria-describedby={errors.reason ? "hand-back-reason-error" : undefined}>
        <legend className="label">Why can&apos;t you do it?</legend>
        <div className="grid gap-2">
          {handBackReasons.map((r) => (
            <label
              key={r.value}
              className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-input border-2 bg-white px-4 py-2.5 text-ink has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-ink ${
                reason === r.value ? "border-brand-600" : "border-control hover:border-brand-600"
              }`}
            >
              <input
                type="radio"
                name="reason"
                value={r.value}
                checked={reason === r.value}
                onChange={() => setReason(r.value)}
                className="size-5 accent-brand-600"
              />
              <span className="font-semibold">{r.label}</span>
            </label>
          ))}
        </div>
        {errors.reason && (
          <p id="hand-back-reason-error" className="field-error mt-2">
            {errors.reason}
          </p>
        )}
      </fieldset>
      <Field
        label={reason === "other" ? `Tell ${customer} why` : `Anything to add for ${customer}`}
        optional={reason !== "other"}
        error={errors.details}
      >
        <textarea name="details" rows={2} maxLength={250} defaultValue={values.details} className="input" />
      </Field>
      <FormMessage error={state.error} />
      <div className="flex flex-wrap gap-3">
        <SubmitButton size="md" tone="danger" pendingText="Saving…" data-testid="hand-back">
          Yes, hand it back
        </SubmitButton>
        <Button variant="secondary" onClick={onClose}>
          Keep the job
        </Button>
      </div>
    </form>
  );
}
