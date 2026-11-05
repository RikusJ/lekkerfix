"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, UserPlus } from "lucide-react";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import { Button, type ButtonVariant } from "@/components/ui";
import type { FormState } from "@/lib/server/form";
import type { PlanCode } from "@/lib/subscriptions";
import {
  addTeamMember,
  cancelPlan,
  changePlan,
  choosePlan,
  removeTeamMember,
  setTeamMemberActive,
  type CheckoutState,
} from "./actions";

// The subscription page's forms. Card details are only ever typed on
// PayFast's own page: this page posts a signed form to PayFast and nothing
// else.

// Chooses a plan, then goes to PayFast's secure checkout with the form the
// server signed.
export function ChoosePlanButton({
  plan,
  label,
  variant,
}: {
  plan: PlanCode;
  label: string;
  variant: ButtonVariant;
}) {
  const [state, action] = useActionState<CheckoutState, FormData>(choosePlan, {});
  const payfast = useRef<HTMLFormElement>(null);

  // Off to PayFast as soon as the server has signed the form.
  useEffect(() => {
    if (state.checkout) payfast.current?.submit();
  }, [state.checkout]);

  return (
    <div className="space-y-3">
      <form action={action}>
        <input type="hidden" name="plan" value={plan} />
        <SubmitButton variant={variant} size="lg" className="w-full" pendingText="Going to PayFast…" icon={<Lock aria-hidden />}>
          {label}
        </SubmitButton>
      </form>
      <FormMessage error={state.error} />
      {state.checkout && (
        <form ref={payfast} method="post" action={state.checkout.action} className="space-y-2">
          {state.checkout.fields.map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
          <p className="text-body-sm text-ink-soft" role="status">
            Taking you to PayFast to pay securely. If nothing happens, press the button below.
          </p>
          <Button type="submit" variant="secondary">
            Continue to PayFast
          </Button>
        </form>
      )}
    </div>
  );
}

export function ChangePlanButton({ plan, label, variant }: { plan: PlanCode; label: string; variant: ButtonVariant }) {
  const [state, action] = useActionState<FormState, FormData>(changePlan, {});
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="plan" value={plan} />
      <SubmitButton variant={variant} size="lg" className="w-full" pendingText="Changing your plan…">
        {label}
      </SubmitButton>
      <FormMessage error={state.error} ok={state.ok} />
    </form>
  );
}

// Keeps the page fresh while it waits for PayFast to confirm a payment.
// PayFast usually tells the server within seconds of the payment.
export function RefreshWhileWaiting({ seconds = 5, forMinutes = 3 }: { seconds?: number; forMinutes?: number }) {
  const router = useRouter();
  useEffect(() => {
    const started = Date.now();
    const timer = setInterval(() => {
      if (Date.now() - started > forMinutes * 60_000) clearInterval(timer);
      else router.refresh();
    }, seconds * 1000);
    return () => clearInterval(timer);
  }, [router, seconds, forMinutes]);
  return null;
}

// Cancels after asking once more, with an optional reason.
export function CancelPlan({ until }: { until: string | null }) {
  const [asking, setAsking] = useState(false);
  const [state, action] = useActionState<FormState, FormData>(cancelPlan, {});
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (asking) box.current?.querySelector<HTMLElement>("textarea")?.focus();
  }, [asking]);

  if (state.ok) return <FormMessage ok={state.ok} />;
  return (
    <div ref={box}>
      {asking ? (
        <form action={action} className="space-y-4 rounded-input bg-alarm-tint p-4 text-alarm-ink sm:p-5">
          <p className="font-bold">Cancel your plan?</p>
          <p>
            PayFast stops taking payments straight away. There&apos;s no fee.
            {until ? ` Everything keeps working until ${until}, the end of the month you've paid for.` : ""} Your details,
            services and reviews are kept.
          </p>
          <Field label="Why are you cancelling?" optional hint="It helps us make LekkerFix better.">
            <textarea name="reason" rows={2} maxLength={300} className="input" />
          </Field>
          <FormMessage error={state.error} />
          <div className="flex flex-wrap gap-3">
            <SubmitButton variant="danger" size="md" pendingText="Cancelling…">
              Cancel my plan
            </SubmitButton>
            <Button variant="secondary" onClick={() => setAsking(false)}>
              Keep my plan
            </Button>
          </div>
        </form>
      ) : (
        <Button variant="secondary" onClick={() => setAsking(true)}>
          Cancel my plan
        </Button>
      )}
    </div>
  );
}

// --- People ------------------------------------------------------------------

export function AddPersonForm() {
  const [state, action] = useActionState<FormState, FormData>(addTeamMember, {});
  return (
    <form action={action} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 sm:items-end">
        <Field label="Their name" error={state.fields?.name}>
          <input name="name" required minLength={2} maxLength={80} autoComplete="off" defaultValue={state.values?.name} className="input" />
        </Field>
        <Field label="What they do" optional hint="For example: Electrician, Assistant">
          <input name="role" maxLength={60} autoComplete="off" defaultValue={state.values?.role} className="input" />
        </Field>
      </div>
      <FormMessage error={state.error} ok={state.ok} />
      <SubmitButton variant="secondary" size="md" icon={<UserPlus aria-hidden />} pendingText="Adding…">
        Add this person
      </SubmitButton>
    </form>
  );
}

export function PersonActions({ id, name, active }: { id: string; name: string; active: boolean }) {
  const [state, action] = useActionState<FormState, FormData>(setTeamMemberActive, {});
  const [removing, setRemoving] = useState(false);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <form action={action}>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="active" value={active ? "0" : "1"} />
          <SubmitButton variant="secondary" size="md" pendingText="Saving…">
            {active ? "No longer works here" : "Works here again"}
          </SubmitButton>
        </form>
        {!active &&
          (removing ? (
            <form action={removeTeamMember} className="flex flex-wrap gap-2">
              <input type="hidden" name="id" value={id} />
              <SubmitButton variant="danger" size="md" pendingText="Removing…">
                Remove {name}
              </SubmitButton>
              <Button variant="tertiary" onClick={() => setRemoving(false)}>
                Keep
              </Button>
            </form>
          ) : (
            <Button variant="tertiary" onClick={() => setRemoving(true)}>
              Remove
            </Button>
          ))}
      </div>
      <FormMessage error={state.error} />
    </div>
  );
}
