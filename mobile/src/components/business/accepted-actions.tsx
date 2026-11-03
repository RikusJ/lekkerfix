// An accepted job with no appointment yet, like the website's
// src/app/business/requests/[id]/accepted-actions.tsx. The main step is
// setting the appointment once the exact time is agreed with the customer.
// The estimate can change, and a business that can't do the job after all
// hands it back with a reason.
import { useState } from "react";
import { View } from "react-native";
import { CalendarCheck, CalendarRange, Undo2 } from "lucide-react-native";
import { checkAppointment, checkEstimate, hourOptions } from "@shared/appointments";
import { handBackReasons, handBackText } from "@shared/jobs";
import type { EstimatePart, Lead } from "@shared/types";
import { Button, Card, Choice, FieldError, Heading, Notice, Text, TextField, confirm } from "@/components/ui";
import { api, errorMessage, fieldErrors } from "@/lib/api";
import { AppointmentFields, type AppointmentValues } from "../appointments/appointment-fields";
import { EstimateFields, type EstimateValues } from "../appointments/estimate-fields";

function capitalise(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function AcceptedActions({
  lead,
  customer,
  onLead,
  onHandedBack,
}: {
  lead: Lead;
  customer: string;
  onLead: (lead: Lead) => void;
  onHandedBack: () => void;
}) {
  const [open, setOpen] = useState<"appointment" | "estimate" | "hand-back" | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const close = (message: string | null = null) => {
    setOpen(null);
    setSaved(message);
  };

  if (open === "appointment") return <AppointmentForm lead={lead} customer={customer} onLead={onLead} onClose={() => close()} />;
  if (open === "estimate") {
    return (
      <EstimateForm
        lead={lead}
        customer={customer}
        onLead={(next) => {
          onLead(next);
          close(`Estimate saved. ${capitalise(customer)} has been told.`);
        }}
        onClose={() => close()}
      />
    );
  }
  if (open === "hand-back") return <HandBackForm lead={lead} customer={customer} onHandedBack={onHandedBack} onClose={() => close()} />;
  return (
    <View style={{ gap: 8 }}>
      {saved ? <Notice tone="success">{saved}</Notice> : null}
      <Button size="lg" icon={CalendarCheck} onPress={() => setOpen("appointment")} fullWidth testID="set-appointment-open">
        Set the appointment
      </Button>
      <Button variant="secondary" icon={CalendarRange} onPress={() => setOpen("estimate")} fullWidth testID="change-estimate-open">
        Change the estimate
      </Button>
      <Text color="inkSoft" style={{ marginTop: 8 }}>
        Can&apos;t do this job after all?
      </Text>
      <Button variant="ghost" icon={Undo2} onPress={() => setOpen("hand-back")} fullWidth testID="hand-back-open">
        Hand it back
      </Button>
    </View>
  );
}

function AppointmentForm({ lead, customer, onLead, onClose }: { lead: Lead; customer: string; onLead: (lead: Lead) => void; onClose: () => void }) {
  // Starts from the estimate's first day and the length the customer asked for.
  const [values, setValues] = useState<AppointmentValues>(() => ({
    date: lead.estimate?.start ?? lead.preferredDate ?? "",
    time: "",
    hours: lead.visit && hourOptions.includes(lead.visit.hours) ? String(lead.visit.hours) : "",
  }));
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const name = capitalise(customer);

  async function save() {
    const checked = checkAppointment(values.date, values.time);
    if (!("iso" in checked)) {
      setErrors({ ...(checked.day ? { date: checked.day } : {}), ...(checked.time ? { time: checked.time } : {}) });
      setError("Choose the day and start time you agreed.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const { lead: next } = await api.setAppointment(lead.id, {
        date: values.date,
        time: values.time,
        hours: values.hours ? Number(values.hours) : null,
        message: message.trim(),
      });
      onLead(next);
    } catch (e) {
      setError(errorMessage(e));
      setErrors(fieldErrors(e));
      setSaving(false);
    }
  }

  return (
    <Card tone="leaf" style={{ gap: 16 }} testID="appointment-form">
      <Heading size="lg">Set the appointment</Heading>
      <Text>
        {`Only once you and ${name} have agreed the exact day and time, by message or phone. ${name} is told, and it goes in your schedule with a reminder the day before.`}
      </Text>
      <AppointmentFields
        values={values}
        onChange={(next) => {
          setValues(next);
          setErrors({});
        }}
        errors={errors}
        withHours
      />
      <TextField
        label={`Message to ${name}`}
        optional
        hint="Anything they should know before you come."
        value={message}
        onChangeText={setMessage}
        multiline
        maxLength={2000}
        testID="appointment-message"
      />
      {error ? <Notice tone="error">{error}</Notice> : null}
      <Button onPress={() => void save()} loading={saving} loadingText="Saving…" fullWidth testID="set-appointment">
        Confirm the appointment
      </Button>
      <Button variant="ghost" onPress={onClose} fullWidth>
        Never mind
      </Button>
    </Card>
  );
}

function EstimateForm({ lead, customer, onLead, onClose }: { lead: Lead; customer: string; onLead: (lead: Lead) => void; onClose: () => void }) {
  const [values, setValues] = useState<EstimateValues>(() => ({
    start: lead.estimate?.start ?? "",
    end: lead.estimate?.end ?? "",
    part: lead.estimate?.part ?? "",
  }));
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const name = capitalise(customer);

  async function save() {
    const checked = checkEstimate(values.start, values.end, values.part);
    if (!("estimate" in checked)) {
      setErrors(checked as Record<string, string>);
      setError("Check the estimate.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const { lead: next } = await api.updateEstimate(lead.id, {
        start: values.start,
        end: values.end || null,
        part: values.part as EstimatePart,
        message: message.trim(),
      });
      onLead(next);
    } catch (e) {
      setError(errorMessage(e));
      setErrors(fieldErrors(e));
      setSaving(false);
    }
  }

  return (
    <Card tone="sand" style={{ gap: 16 }} testID="estimate-form">
      <Heading size="lg">Change the estimate</Heading>
      <Text color="inkSoft">{`${name} is told the new estimate. It's still not an appointment.`}</Text>
      <EstimateFields
        values={values}
        onChange={(next) => {
          setValues(next);
          setErrors({});
        }}
        errors={errors}
      />
      <TextField
        label={`Message to ${name}`}
        optional
        hint="For example: The part only arrives on Thursday."
        value={message}
        onChangeText={setMessage}
        multiline
        maxLength={2000}
        testID="estimate-message"
      />
      {error ? <Notice tone="error">{error}</Notice> : null}
      <Button onPress={() => void save()} loading={saving} loadingText="Saving…" fullWidth testID="change-estimate">
        Save the estimate
      </Button>
      <Button variant="ghost" onPress={onClose} fullWidth>
        Never mind
      </Button>
    </Card>
  );
}

function HandBackForm({ lead, customer, onHandedBack, onClose }: { lead: Lead; customer: string; onHandedBack: () => void; onClose: () => void }) {
  const [reason, setReason] = useState<string | null>(null);
  const [details, setDetails] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const name = capitalise(customer);

  async function handBack() {
    const checked = handBackText(reason, details);
    if ("error" in checked) {
      setErrors({ [reason === "other" ? "details" : "reason"]: checked.error });
      return;
    }
    const sure = await confirm({
      title: "Hand this job back?",
      message: `${name} is told, with your reason, and can choose another business. You won't see the request again.`,
      confirmText: "Yes, hand it back",
      cancelText: "Keep the job",
      destructive: true,
    });
    if (!sure) return;
    setError(null);
    setSaving(true);
    try {
      await api.handBackLead(lead.id, { reason: reason ?? "", details: details.trim() });
      onHandedBack();
    } catch (e) {
      setError(errorMessage(e));
      setErrors(fieldErrors(e));
      setSaving(false);
    }
  }

  return (
    <Card tone="sand" style={{ gap: 16 }} testID="hand-back-form">
      <Heading size="lg">Hand this job back?</Heading>
      <Text>{`${name} is told, with your reason, and can choose another business.`}</Text>
      <View style={{ gap: 8 }} accessibilityRole="radiogroup" accessibilityLabel="Why can't you do it?">
        <Text weight="bold">Why can&apos;t you do it?</Text>
        {handBackReasons.map((r) => (
          <Choice
            key={r.value}
            title={r.label}
            selected={reason === r.value}
            onPress={() => {
              setReason(r.value);
              setErrors({});
            }}
          />
        ))}
        <FieldError error={errors.reason} />
      </View>
      <TextField
        label={reason === "other" ? `Tell ${name} why` : `Anything to add for ${name}`}
        optional={reason !== "other"}
        value={details}
        onChangeText={(text) => {
          setDetails(text);
          setErrors({});
        }}
        error={errors.details}
        multiline
        maxLength={250}
        testID="hand-back-details"
      />
      {error ? <Notice tone="error">{error}</Notice> : null}
      <Button variant="danger" onPress={() => void handBack()} loading={saving} loadingText="Saving…" fullWidth testID="hand-back">
        Hand it back
      </Button>
      <Button variant="ghost" onPress={onClose} fullWidth>
        Keep the job
      </Button>
    </Card>
  );
}
