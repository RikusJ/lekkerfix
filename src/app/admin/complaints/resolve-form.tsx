"use client";

import { useActionState } from "react";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import { resolveComplaintAction } from "../actions";

// Closes a complaint with a note for the customer: what the team did.
export function ResolveForm({ id }: { id: string }) {
  const [state, action] = useActionState(resolveComplaintAction, {});
  return (
    <form action={action} noValidate className="space-y-3 border-t border-line pt-4">
      <input type="hidden" name="id" value={id} />
      <Field
        label="What did you do?"
        hint="The customer sees this on their request page and by email."
        error={state.fields?.note}
      >
        <textarea
          name="note"
          rows={3}
          maxLength={2000}
          defaultValue={state.values?.note}
          className="input"
          placeholder="For example: We spoke to the business. They'll come back on Friday to finish the job at no cost."
        />
      </Field>
      <FormMessage error={state.fields?.note ? undefined : state.error} ok={state.ok} />
      <SubmitButton size="md" pendingText="Saving…">
        Mark as resolved
      </SubmitButton>
    </form>
  );
}
