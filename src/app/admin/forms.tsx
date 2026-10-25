"use client";

import { useActionState, useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react";
import { useFormStatus } from "react-dom";
import { Check, Save, TriangleAlert } from "lucide-react";
import { Field, FormMessage } from "@/components/form";
import { Button, type ButtonVariant } from "@/components/ui";
import type { FormState } from "@/lib/server/form";
import type { BusinessChecks, BusinessStatus } from "@/lib/types";
import {
  saveBusinessChecks,
  saveBusinessNote,
  saveBusinessSlug,
  setBusinessStatus,
} from "./actions";

type Action = (state: FormState, form: FormData) => Promise<FormState>;

// A submit button for actions inside lists and panels. With a name and
// value, only the button that was pressed shows the spinner; while the form
// is sending, the others ignore presses.
export function FormButton({
  children,
  variant = "secondary",
  name,
  value,
  pendingText,
  icon,
  className,
}: {
  children: ReactNode;
  variant?: ButtonVariant;
  name?: string;
  value?: string;
  pendingText?: string;
  icon?: ReactNode;
  className?: string;
}) {
  const { pending, data } = useFormStatus();
  const pressed = pending && (!name || data?.get(name) === value);
  return (
    <Button
      type="submit"
      variant={variant}
      name={name}
      value={value}
      icon={icon}
      loading={pressed}
      loadingText={pendingText}
      aria-disabled={pending || undefined}
      onClick={(e) => {
        if (pending) e.preventDefault();
      }}
      className={className}
    >
      {children}
    </Button>
  );
}

// After a save that went wrong, move focus to the first field with a
// problem (or the first choice in a group with one), else show the form's
// message.
export function useFocusFirstProblem(form: RefObject<HTMLFormElement | null>, state: FormState) {
  useEffect(() => {
    if (!state.error || !form.current) return;
    const field = form.current.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid] input');
    if (field) field.focus();
    else form.current.querySelector('[role="alert"]')?.scrollIntoView({ block: "center" });
  }, [state, form]);
}

// A form for one quick action (a button and some hidden fields), with its
// result shown underneath.
export function ActionForm({
  action,
  children,
  className = "",
}: {
  action: Action;
  children: ReactNode;
  className?: string;
}) {
  const [state, formAction] = useActionState(action, {});
  return (
    <form action={formAction} className={className}>
      {children}
      {(state.error || state.ok) && (
        <div className="mt-3 basis-full">
          <FormMessage error={state.error} ok={state.ok} />
        </div>
      )}
    </form>
  );
}

// The red box a destructive action shows before it runs: what will happen,
// then "Yes, …" (the danger button) and a way back. Focus moves into the box
// when it opens and back to the button that opened it when it closes.
function ConfirmBox({
  title,
  children,
  confirm,
  cancelLabel,
  onCancel,
}: {
  title: ReactNode;
  children?: ReactNode;
  confirm: ReactNode;
  cancelLabel: string;
  onCancel: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useEffect(() => {
    box.current?.focus();
  }, []);
  return (
    <div
      ref={box}
      tabIndex={-1}
      role="group"
      aria-labelledby={titleId}
      className="rounded-input border-2 border-alarm bg-alarm-tint p-4 text-alarm-ink sm:p-5"
      onKeyDown={(e) => {
        if (e.key === "Escape") onCancel();
      }}
    >
      <p id={titleId} className="flex items-start gap-2.5 font-bold [overflow-wrap:anywhere]">
        <TriangleAlert className="mt-0.5 size-[1.375rem] shrink-0 text-alarm" aria-hidden />
        <span className="min-w-0">{title}</span>
      </p>
      {children && <div className="mt-1.5 [overflow-wrap:anywhere]">{children}</div>}
      <div className="mt-4 flex flex-wrap gap-2">
        {confirm}
        <Button variant="secondary" onClick={onCancel}>
          {cancelLabel}
        </Button>
      </div>
    </div>
  );
}

// Destructive actions ask once more before they run.
export function ConfirmForm({
  action,
  fields,
  label,
  icon,
  title,
  warning,
  confirmLabel,
  cancelLabel = "No, keep it",
  pendingText,
}: {
  action: Action;
  fields: Record<string, string>;
  label: string; // the button that opens the box
  icon?: ReactNode;
  title: ReactNode;
  warning?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  pendingText?: string;
}) {
  const [state, formAction] = useActionState(action, {});
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const reopened = useRef(false);

  useEffect(() => {
    if (!open && reopened.current) opener.current?.focus();
  }, [open]);

  if (!open) {
    return (
      <div className="min-w-0">
        <Button
          ref={opener}
          variant="secondary"
          icon={icon}
          onClick={() => {
            reopened.current = true;
            setOpen(true);
          }}
        >
          {label}
        </Button>
        {state.error && (
          <div className="mt-3">
            <FormMessage error={state.error} />
          </div>
        )}
      </div>
    );
  }
  return (
    <form action={formAction} className="min-w-0">
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <ConfirmBox
        title={title}
        cancelLabel={cancelLabel}
        onCancel={() => setOpen(false)}
        confirm={
          <FormButton variant="danger" pendingText={pendingText}>
            {confirmLabel}
          </FormButton>
        }
      >
        {warning}
        {state.error && (
          <div className="mt-3">
            <FormMessage error={state.error} />
          </div>
        )}
      </ConfirmBox>
    </form>
  );
}

// --- Business panels ------------------------------------------------------------

// Approve and "move back to waiting" run straight away; suspending asks
// first, because the business disappears from the site.
export function StatusForm({ id, name, status }: { id: string; name: string; status: BusinessStatus }) {
  const [state, action] = useActionState(setBusinessStatus, {});
  // The status the box was opened for, so it closes once the status changes.
  const [confirmingFor, setConfirmingFor] = useState<BusinessStatus | null>(null);
  const confirming = confirmingFor === status;

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="id" value={id} />
      {confirming ? (
        <ConfirmBox
          title={`Suspend ${name}?`}
          cancelLabel="No, keep it listed"
          onCancel={() => setConfirmingFor(null)}
          confirm={
            <FormButton variant="danger" name="status" value="suspended" pendingText="Suspending…">
              Yes, suspend it
            </FormButton>
          }
        >
          It disappears from the site and can&apos;t send quotes until you approve it again. Its services and
          quotes are kept.
        </ConfirmBox>
      ) : (
        <div className="flex flex-wrap gap-2">
          {status !== "approved" && (
            <FormButton variant="primary" name="status" value="approved" icon={<Check aria-hidden />} pendingText="Approving…">
              Approve
            </FormButton>
          )}
          {status !== "pending" && (
            <FormButton name="status" value="pending" pendingText="Moving…">
              Move back to waiting
            </FormButton>
          )}
          {status !== "suspended" && (
            <Button variant="secondary" onClick={() => setConfirmingFor(status)}>
              Suspend
            </Button>
          )}
        </div>
      )}
      <FormMessage error={state.error} ok={state.ok} />
    </form>
  );
}

const checkLabels: { name: string; key: keyof BusinessChecks; label: string; hint: string }[] = [
  { name: "id_checked", key: "id", label: "ID checked", hint: "Their ID matches the person who signed up." },
  { name: "background_checked", key: "background", label: "Background checked", hint: "Criminal record check is clear." },
  { name: "licence_checked", key: "licence", label: "Licence checked", hint: "Trade registration or licence is valid." },
  { name: "insurance_checked", key: "insurance", label: "Insurance checked", hint: "Public liability cover is in place." },
];

// A tick box in a bordered row you can press anywhere on.
export function CheckRow({
  name,
  label,
  hint,
  defaultChecked,
}: {
  name: string;
  label: string;
  hint: string;
  defaultChecked: boolean;
}) {
  return (
    <label className="flex min-h-14 cursor-pointer items-start gap-3 rounded-input border-[1.5px] border-control bg-white px-4 py-3 transition hover:border-ink hover:bg-brand-50 has-checked:border-2 has-checked:border-brand-600 has-checked:bg-brand-100">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="mt-0.5 size-6 shrink-0" />
      <span className="min-w-0">
        <span className="block font-bold">{label}</span>
        <span className="block text-ink-soft">{hint}</span>
      </span>
    </label>
  );
}

export function ChecksForm({ id, checks }: { id: string; checks: BusinessChecks }) {
  const [state, action] = useActionState(saveBusinessChecks, {});
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="id" value={id} />
      <p className="text-ink-soft">Ticked checks show as badges on their public page.</p>
      <ul className="space-y-2">
        {checkLabels.map((c) => (
          <li key={c.name}>
            <CheckRow name={c.name} label={c.label} hint={c.hint} defaultChecked={checks[c.key]} />
          </li>
        ))}
      </ul>
      <FormMessage error={state.error} ok={state.ok} />
      <FormButton icon={<Save aria-hidden />} pendingText="Saving…">
        Save checks
      </FormButton>
    </form>
  );
}

export function NoteForm({ id, note }: { id: string; note: string }) {
  const [state, action] = useActionState(saveBusinessNote, {});
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="id" value={id} />
      <Field label="Note to the business" hint="They see this on their dashboard. Leave it empty to remove it.">
        <textarea
          name="note"
          rows={4}
          maxLength={2000}
          defaultValue={state.values?.note ?? note}
          placeholder="For example: please upload a copy of your plumbing registration."
          className="input"
        />
      </Field>
      <FormMessage error={state.error} ok={state.ok} />
      <FormButton icon={<Save aria-hidden />} pendingText="Saving…">
        Save note
      </FormButton>
    </form>
  );
}

export function SlugForm({ id, slug }: { id: string; slug: string }) {
  const [state, action] = useActionState(saveBusinessSlug, {});
  const form = useRef<HTMLFormElement>(null);
  useFocusFirstProblem(form, state);
  const shown = state.values?.slug ?? slug;
  return (
    <form ref={form} action={action} noValidate className="space-y-4">
      <input type="hidden" name="id" value={id} />
      <Field
        label="Web address"
        hint={
          <>
            Their page is at <span className="font-bold text-ink [overflow-wrap:anywhere]">/pros/{shown}</span>. Old
            links stop working when this changes.
          </>
        }
        error={state.fields?.slug}
      >
        <input
          name="slug"
          maxLength={80}
          defaultValue={shown}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className="input"
        />
      </Field>
      <FormMessage error={state.fields?.slug ? undefined : state.error} ok={state.ok} />
      <FormButton icon={<Save aria-hidden />} pendingText="Saving…">
        Save address
      </FormButton>
    </form>
  );
}
