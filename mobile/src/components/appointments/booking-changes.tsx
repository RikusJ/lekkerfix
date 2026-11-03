// Changing a confirmed appointment, the same for the business and the
// customer: the new time one side asked for (accept it, keep the old one,
// or take your own ask back), and the forms to ask for a new time or
// cancel with a reason. The website has these on /business/requests/[id]
// and /jobs/[id].
import { useState } from "react";
import { View } from "react-native";
import { CalendarClock, CircleX } from "lucide-react-native";
import type { MoveInput } from "@shared/api/contract";
import { appointmentText, checkAppointment } from "@shared/appointments";
import type { Appointment, Party } from "@shared/types";
import { Button, Card, Heading, Notice, Text, TextField, useLargeText } from "@/components/ui";
import { errorMessage, fieldErrors } from "@/lib/api";
import { AppointmentFields, type AppointmentValues } from "./appointment-fields";

export function MoveNotice({
  move,
  hours,
  me,
  other,
  onAnswer,
}: {
  move: NonNullable<Appointment["move"]>;
  hours: number | null;
  me: Party;
  other: string; // the other side's name
  // accept: false keeps the old time, or takes back your own ask.
  onAnswer: (accept: boolean) => Promise<void>;
}) {
  const large = useLargeText();
  const [saving, setSaving] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const newTime = appointmentText(move.startsAt, hours);

  async function answer(accept: boolean) {
    setError(null);
    setSaving(accept);
    try {
      await onAnswer(accept);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(null);
    }
  }

  if (move.by === me) {
    return (
      <Notice tone="sand" icon={CalendarClock} title={`You asked to move it to ${newTime}`} testID="move-waiting">
        <View style={{ gap: 12 }}>
          <Text>Waiting for {other} to accept. Until then, the time agreed stays.</Text>
          {error ? <Notice tone="error">{error}</Notice> : null}
          <Button variant="secondary" onPress={() => void answer(false)} loading={saving === false} loadingText="Saving…" testID="take-back-move">
            Take back my request
          </Button>
        </View>
      </Notice>
    );
  }
  return (
    <Notice tone="peach" icon={CalendarClock} title={`${other} asked to move it to ${newTime}`} testID="move-asked">
      <View style={{ gap: 12 }}>
        {move.note ? <Text>“{move.note}”</Text> : null}
        {error ? <Notice tone="error">{error}</Notice> : null}
        <View style={{ flexDirection: large ? "column" : "row", flexWrap: "wrap", gap: 8 }}>
          <Button onPress={() => void answer(true)} loading={saving === true} loadingText="Saving…" testID="accept-move">
            Accept the new time
          </Button>
          <Button variant="secondary" onPress={() => void answer(false)} loading={saving === false} loadingText="Saving…" testID="keep-time">
            Keep the time we agreed
          </Button>
        </View>
      </View>
    </Notice>
  );
}

// An accepted job without an appointment (accepted) can only be cancelled:
// the time is agreed by message or phone first.
export function BookingChanges({
  other,
  moving,
  accepted = false,
  onMove,
  onCancel,
}: {
  other: string; // the other side's name
  moving: boolean; // this side already asked for a new time
  accepted?: boolean;
  onMove: (input: MoveInput) => Promise<void>;
  onCancel: (reason: string) => Promise<void>;
}) {
  const [open, setOpen] = useState<"move" | "cancel" | null>(null);
  const [values, setValues] = useState<AppointmentValues>({ date: "", time: "", hours: "" });
  const [note, setNote] = useState("");
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [sent, setSent] = useState(false);

  function close() {
    setOpen(null);
    setErrors({});
    setError(null);
  }

  async function run(action: () => Promise<void>) {
    setError(null);
    setSaving(true);
    try {
      await action();
      setSent(open === "move");
      close();
    } catch (e) {
      setError(errorMessage(e));
      setErrors(fieldErrors(e));
    } finally {
      setSaving(false);
    }
  }

  function sendMove() {
    const checked = checkAppointment(values.date, values.time);
    if (!("iso" in checked)) {
      setErrors(checked as Record<string, string>);
      setError("Choose the new day and time.");
      return;
    }
    void run(() => onMove({ date: values.date, time: values.time, note: note.trim() }));
  }

  function sendCancel() {
    if (reason.trim().length < 3) {
      setErrors({ reason: "Say in a few words why you're cancelling." });
      return;
    }
    void run(() => onCancel(reason.trim()));
  }

  if (open === "move") {
    return (
      <Card tone="sand" style={{ gap: 16 }} testID="move-form">
        <Heading size="lg">Ask for a new time</Heading>
        <Text color="inkSoft">{other} is asked to accept it. Until they do, the time agreed stays.</Text>
        <AppointmentFields
          values={values}
          onChange={(next) => {
            setValues(next);
            setErrors({});
          }}
          errors={errors}
          dayLabel="New day"
          timeLabel="New start time"
        />
        <TextField label={`Message to ${other}`} optional value={note} onChangeText={setNote} maxLength={300} testID="move-note" />
        {error ? <Notice tone="error">{error}</Notice> : null}
        <Button onPress={sendMove} loading={saving} loadingText="Sending…" fullWidth testID="send-move">
          Send the new time
        </Button>
        <Button variant="ghost" onPress={close} fullWidth>
          Never mind
        </Button>
      </Card>
    );
  }

  if (open === "cancel") {
    return (
      <Card tone="sand" style={{ gap: 16 }} testID="cancel-form">
        <Heading size="lg">{accepted ? "Cancel this job?" : "Cancel this appointment?"}</Heading>
        <Text>
          {accepted
            ? `${other} is told straight away. If the estimated day doesn't suit you, a message or a call to agree another day is often easier.`
            : `${other} is told straight away. Asking for a new time is often easier for both of you.`}
        </Text>
        <TextField
          label={`Why? ${other} sees this`}
          value={reason}
          onChangeText={(text) => {
            setReason(text);
            setErrors({});
          }}
          error={errors.reason}
          multiline
          maxLength={300}
          testID="cancel-reason"
        />
        {error && !errors.reason ? <Notice tone="error">{error}</Notice> : null}
        <Button variant="danger" onPress={sendCancel} loading={saving} loadingText="Cancelling…" fullWidth testID="confirm-cancel-booking">
          Yes, cancel it
        </Button>
        <Button variant="ghost" onPress={close} fullWidth>
          {accepted ? "Keep the job" : "Keep the appointment"}
        </Button>
      </Card>
    );
  }

  return (
    <View style={{ gap: 8 }}>
      {sent ? <Notice tone="success">We&apos;ve asked {other}. The time changes once they accept it.</Notice> : null}
      {!accepted ? (
        <Button variant="secondary" icon={CalendarClock} onPress={() => setOpen("move")} fullWidth testID="ask-new-time">
          {moving ? "Ask for a different time" : "Ask for a new time"}
        </Button>
      ) : null}
      <Button variant="ghost" icon={CircleX} onPress={() => setOpen("cancel")} fullWidth testID="cancel-booking">
        {accepted ? "Cancel this job" : "Cancel appointment"}
      </Button>
    </View>
  );
}
