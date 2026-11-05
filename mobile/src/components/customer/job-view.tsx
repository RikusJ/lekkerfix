// A customer's request, like the website's src/app/jobs/[id]/job-view.tsx.
// The page leads with how it stands (waiting for the business they chose,
// choosing another, the booking or the cancellation), then the messages
// with the business, a review and a complaint once booked, what was asked
// for, and how to keep the request: in the account, on this phone or by
// its private link.
import { useState } from "react";
import { Image, Modal, Platform, Pressable, ScrollView, Share, View } from "react-native";
import { router } from "expo-router";
import * as Clipboard from "expo-clipboard";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  CalendarCheck,
  CalendarClock,
  CalendarPlus,
  CalendarRange,
  Camera,
  Check,
  CircleCheck,
  Clock,
  Copy,
  Flag,
  Images,
  MapPin,
  Share2,
  Star,
  Store,
  X,
} from "lucide-react-native";
import { appointmentText, googleCalendarUrl } from "@shared/appointments";
import { MAX_COMPLAINT_PHOTOS, complaintReasonLabel, complaintReasons } from "@shared/complaints";
import { proNoun } from "@shared/data";
import {
  estimateText,
  formatDate,
  formatDateTime,
  frequencyLabel,
  jobStage,
  preferredText,
  urgencyLabel,
  whenText,
} from "@shared/jobs";
import { distanceKm } from "@shared/places";
import { listingPrice } from "@shared/prices";
import type { ComplaintReason, CustomerJob, JobBusiness, Service } from "@shared/types";
import { BookingChanges, MoveNotice } from "@/components/appointments/booking-changes";
import { ContactButtons, Conversation, openLink } from "@/components/conversation";
import { Avatar, Badge, Button, Card, Choice, FieldError, Heading, JobStatusBadge, Notice, Stars, Text, TextField, VerifiedBadges, showMessage } from "@/components/ui";
import { api, errorMessage, fieldErrors } from "@/lib/api";
import { siteUrl } from "@/lib/env";
import { customerHref, jobHref, proHref, requestHref } from "@/lib/routes";
import { colors, radii } from "@/lib/theme";
import { BusinessChoice } from "./business-choice";
import { formatKm, yearsText } from "./pro-card";
import { IconLine, firstName } from "./parts";
import { addPhotos } from "./photos";
import { formatPhone } from "@shared/phone";

// How the page offers to keep the request (see RequestSaveState in
// @shared/types): in the signed-in customer's account, can be saved to it,
// a guest, or nothing to say about accounts (a business or admin).
export type KeepState = "yours" | "can-save" | "guest" | null;

// Shows the request as a change left it.
type OnJob = (job: CustomerJob) => void;

// Runs a change to the request, keeping its error for the box it's in.
function useChange(onJob: OnJob) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function run(change: () => Promise<CustomerJob>) {
    setError(null);
    setPending(true);
    try {
      onJob(await change());
      return true;
    } catch (e) {
      setError(errorMessage(e));
      return false;
    } finally {
      setPending(false);
    }
  }
  return { pending, error, setError, run };
}

function pointOf(job: CustomerJob) {
  const { lat, lng } = job.location;
  return lat !== undefined && lng !== undefined ? { lat, lng } : undefined;
}

// The top of the page: "Request #1006 sent" right after sending, the
// status badge, the title, one line about it and the steps it goes through.
export function JobHeader({ job, service, fresh }: { job: CustomerJob; service?: Service; fresh: boolean }) {
  const extra = job.urgency === "emergency" ? null : job.visit ? frequencyLabel(job.visit.frequency) : urgencyLabel(job.urgency);
  return (
    <View style={{ gap: 12 }}>
      {fresh ? (
        <Notice tone="success" title={`Request #${job.number} sent`} testID="job-sent">
          {job.business
            ? `${job.business.name} can see it now. Their answer appears on this page.`
            : "It's saved. Choose a business below to send it to."}
        </Notice>
      ) : null}
      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <JobStatusBadge
            status={job.status}
            hasAppointment={job.appointment !== null}
            needsBusiness={job.status === "open" && !job.business}
            testID="job-status"
          />
          {job.urgency === "emergency" ? <Badge tone="emergency">Emergency</Badge> : extra ? <Badge tone="neutral">{extra}</Badge> : null}
        </View>
        <Text size="2xl" weight="bold" tracking="tight" accessibilityRole="header">
          {job.title}
        </Text>
        <Text color="inkSoft">
          Request #{job.number} · {service?.name ?? "Home service"} · Sent {formatDate(job.createdAt)}
        </Text>
      </View>
      {job.status !== "cancelled" ? <Tracker job={job} /> : null}
    </View>
  );
}

// Sent, Accepted, Time agreed, Done. Steps behind are ticked; the next one
// has an orange outline, so an accepted job doesn't look finished.
function Tracker({ job }: { job: CustomerJob }) {
  const stages = ["Sent", "Accepted", "Time agreed", "Done"];
  const reached = { waiting: 1, accepted: 2, appointment: 3, completed: 4, cancelled: 0 }[jobStage(job)];
  const label = reached >= stages.length ? "Done" : `Next: ${stages[reached]}`;
  return (
    <View style={{ flexDirection: "row" }} accessible accessibilityLabel={`Progress. ${label}`}>
      {stages.map((s, i) => {
        const done = i < reached;
        const next = i === reached;
        return (
          <View key={s} style={{ flex: 1, alignItems: "center", gap: 6 }}>
            <View
              style={{
                width: 34,
                height: 34,
                borderRadius: 17,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: done ? colors.success : colors.white,
                borderWidth: done ? 0 : 2,
                borderColor: next ? colors.brand600 : colors.line,
              }}
            >
              {done ? (
                <Check size={18} color={colors.white} strokeWidth={3} />
              ) : (
                <Text weight="bold" color={next ? "brand700" : "inkSoft"}>
                  {i + 1}
                </Text>
              )}
            </View>
            <Text size="sm" weight={next ? "bold" : "normal"} color={done || next ? "ink" : "inkSoft"} align="center">
              {s}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

function kmFrom(job: CustomerJob, business: JobBusiness) {
  const point = pointOf(job);
  if (!point || business.lat === null || business.lng === null) return undefined;
  return distanceKm(point, { lat: business.lat, lng: business.lng });
}

// The business the request is with: who they are, and how to reach them.
function BusinessCard({ job, business, service }: { job: CustomerJob; business: JobBusiness; service?: Service }) {
  const km = kmFrom(job, business);
  const first = firstName(business.contactName);
  return (
    <Card style={{ gap: 14 }} testID="job-business">
      <View style={{ flexDirection: "row", gap: 12 }}>
        <Avatar name={business.name} color={business.color} logo={business.logo} size={56} />
        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
          <Text size="lg" weight="bold">
            {business.name}
          </Text>
          <Text color="inkSoft">
            {business.contactName} · {service?.pro ?? "Pro"}
            {business.yearsExperience ? ` · ${yearsText(business.yearsExperience)}` : ""}
          </Text>
          <IconLine icon={MapPin}>{km !== undefined ? `${business.base}, ${formatKm(km)} away` : `Based in ${business.base}`}</IconLine>
          <VerifiedBadges business={business} compact />
        </View>
      </View>
      <ContactButtons
        phone={business.phone}
        name={first}
        whatsappText={`Hi ${first}, it's about my LekkerFix request #${job.number}: ${job.title}`}
      />
      {business.listed ? (
        <Button variant="ghost" size="sm" onPress={() => router.push(proHref(business.slug))} style={{ marginLeft: -12 }} testID="job-business-profile">
          {`See ${business.name}'s profile and reviews`}
        </Button>
      ) : null}
    </Card>
  );
}

// An open request with the business the customer chose: waiting for them
// to accept it. The customer can choose someone else instead,
// or cancel.
export function Waiting({
  job,
  business,
  service,
  onJob,
  onCancel,
}: {
  job: CustomerJob;
  business: JobBusiness;
  service?: Service;
  onJob: OnJob;
  onCancel: () => void;
}) {
  const { pending, error, run } = useChange(onJob);
  const [switching, setSwitching] = useState(false);
  const first = firstName(business.contactName);
  const wish = job.urgency === "emergency" ? null : preferredText(job);
  return (
    <View style={{ gap: 16 }} testID="job-waiting">
      <Notice tone="sand" icon={Clock} title={`Sent to ${business.name}`}>
        {`Waiting for ${first} to accept it. When they do, they give an estimated day, and then agree the exact time with you. You'll see it here${job.email ? " and by email" : ""}. You can call, WhatsApp or message them in the meantime. This page updates by itself.${wish ? `\n\nYou asked for: ${wish}. This is your preference, not an appointment.` : ""}`}
      </Notice>

      <BusinessCard job={job} business={business} service={service} />

      <Card style={{ gap: 6 }}>
        <Text size="lg" weight="bold">
          The price
        </Text>
        {job.listing ? (
          <Text>
            {job.listing.name}:{" "}
            <Text weight="bold" tabular>
              {listingPrice(job.listing)}
            </Text>
          </Text>
        ) : (
          <Text>{`${first} agrees the price with you before any work starts.`}</Text>
        )}
        <Text color="inkSoft">You pay {first} directly. LekkerFix doesn&apos;t take payments.</Text>
      </Card>

      {error ? <Notice tone="error">{error}</Notice> : null}

      {switching && service ? (
        <View style={{ gap: 12 }}>
          <Heading size="lg" action={<Button variant="ghost" size="sm" icon={X} onPress={() => setSwitching(false)}>Close</Button>}>
            {`Choose a different ${proNoun(service)}`}
          </Heading>
          <Text color="inkSoft">Your request moves to the one you choose, and {business.name} won&apos;t see it any more.</Text>
          <BusinessChoice
            service={service}
            point={pointOf(job)}
            exclude={[business.slug, ...job.declined.map((d) => d.slug)]}
            chooseLabel="Send to"
            onChoose={(c) =>
              void run(() => api.chooseBusiness(job.id, c.slug, c.listingId)).then((ok) => {
                if (ok) setSwitching(false);
              })
            }
          />
        </View>
      ) : (
        <View style={{ gap: 4 }}>
          <Button variant="secondary" icon={Store} onPress={() => setSwitching(true)} loading={pending} fullWidth testID="job-choose-different">
            Choose someone else
          </Button>
          <Button variant="ghost" onPress={onCancel} style={{ alignSelf: "center" }} testID="job-cancel">
            Cancel request
          </Button>
        </View>
      )}
    </View>
  );
}

// The business turned it down (or left): the customer chooses another.
export function ChooseAnother({ job, service, onJob, onCancel }: { job: CustomerJob; service?: Service; onJob: OnJob; onCancel: () => void }) {
  const { error, run } = useChange(onJob);
  const latest = job.declined[0];
  return (
    <View style={{ gap: 16 }} testID="job-choose">
      <Card tone="peach" style={{ gap: 8, padding: 20 }}>
        <Text size="xl" weight="bold" accessibilityRole="header">
          {latest ? `${latest.name} can't take this job` : "Choose a business for your request"}
        </Text>
        {latest?.reason ? <Text>They said: “{latest.reason}”</Text> : null}
        <Text>Choose another {proNoun(service)} below and we&apos;ll send it straight to them. Your details stay the same.</Text>
        {job.declined.length > 1 ? (
          <Text color="inkSoft">Also couldn&apos;t take it: {job.declined.slice(1).map((d) => d.name).join(", ")}.</Text>
        ) : null}
      </Card>
      {error ? <Notice tone="error">{error}</Notice> : null}
      {service ? (
        <BusinessChoice
          service={service}
          point={pointOf(job)}
          exclude={job.declined.map((d) => d.slug)}
          chooseLabel="Send to"
          onChoose={(c) => void run(() => api.chooseBusiness(job.id, c.slug, c.listingId))}
        />
      ) : null}
      <Button variant="ghost" onPress={onCancel} style={{ alignSelf: "center" }} testID="job-cancel">
        Cancel request
      </Button>
    </View>
  );
}

// Accepted: the business will do the job and gave an estimated day or
// days. The exact time isn't agreed yet, so there's nothing for a calendar.
export function Accepted({ job, service, business, onJob }: { job: CustomerJob; service?: Service; business: JobBusiness; onJob: OnJob }) {
  const first = firstName(business.contactName);
  const estimate = job.estimate ? estimateText(job.estimate) : null;
  return (
    <View style={{ gap: 16 }} testID="job-accepted">
      <Card tone="info" style={{ gap: 12, padding: 20 }}>
        <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ paddingTop: 2 }}>
            <CalendarRange size={28} color={colors.info} />
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text size="xl" weight="bold" color="ink" accessibilityRole="header">
              {`${business.name} accepted your request`}
            </Text>
            {estimate ? (
              <Text color="ink">
                Estimated: <Text weight="bold" color="ink">{estimate}</Text>
              </Text>
            ) : null}
            {job.estimate?.updatedAt ? <Text color="ink">{`Updated ${formatDateTime(job.estimate.updatedAt)}`}</Text> : null}
            <Text color="ink">
              {`${estimate ? "This is an estimate, not an appointment yet. " : ""}${first} will contact you on ${formatPhone(job.phone)} to agree the exact time. You can also call, WhatsApp or message them below.`}
            </Text>
          </View>
        </View>
      </Card>

      <BusinessCard job={job} business={business} service={service} />

      <Card style={{ gap: 8 }}>
        <Text size="lg" weight="bold">
          What you agreed
        </Text>
        <Row label={job.listing ? job.listing.name : "Price"} value={job.listing ? listingPrice(job.listing) : "Agreed with you"} tabular />
        {estimate ? <Row label="Estimated" value={estimate} /> : null}
        <Text color="inkSoft">You pay {first} directly. LekkerFix doesn&apos;t take payments.</Text>
      </Card>

      <BookingChanges
        other={business.name}
        moving={false}
        accepted
        onMove={async () => {}}
        onCancel={async (reason) => onJob(await api.cancelBooking(job.id, reason))}
      />
    </View>
  );
}

// A confirmed appointment, or a job the business marked completed: the
// customer confirms it's done, or reports a problem to the LekkerFix team.
export function Booked({ job, service, business, onJob }: { job: CustomerJob; service?: Service; business: JobBusiness; onJob: OnJob }) {
  const first = firstName(business.contactName);
  const done = job.status === "done";
  const confirmed = done && job.completionConfirmedAt !== null;
  const appointment = job.appointment;
  const startsAt = appointment?.startsAt ?? null;
  const when = startsAt ? appointmentText(startsAt, appointment?.hours) : null;
  const [reporting, setReporting] = useState(false);
  const { pending, error, run } = useChange(onJob);
  return (
    <View style={{ gap: 16 }} testID="job-booked">
      <Card tone="leaf" style={{ gap: 12, padding: 20 }}>
        <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ paddingTop: 2 }}>
            {done ? <CircleCheck size={28} color={colors.success} /> : <CalendarCheck size={28} color={colors.success} />}
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text size="xl" weight="bold" color="successInk" accessibilityRole="header">
              {confirmed
                ? "This job is done"
                : done
                  ? `${business.name} marked this job as completed`
                  : when
                    ? `Appointment confirmed: ${when}`
                    : `You're booked with ${business.name}`}
            </Text>
            <Text color="successInk">
              {confirmed
                ? `How did ${first} do? Leave a review below to help others choose.`
                : done
                  ? "Is everything done? Confirm it, or tell us if something isn't right."
                  : `${business.name} is coming then. ${first} has your number (${formatPhone(job.phone)}) and address.`}
            </Text>
          </View>
        </View>
        {!done && startsAt ? (
          <Button
            variant="secondary"
            icon={CalendarPlus}
            fullWidth
            onPress={() =>
              void openLink(
                googleCalendarUrl({
                  uid: job.id,
                  title: `${business.name}: ${job.title}`,
                  startsAt,
                  hours: appointment?.hours ?? null,
                  details: `${business.contactName}${business.phone ? `, ${formatPhone(business.phone)}` : ""}. LekkerFix request #${job.number}.`,
                  location: [job.address, job.location.label].filter(Boolean).join(", "),
                }),
                "Add it to your calendar by hand.",
              )
            }
            testID="job-add-to-calendar"
          >
            Add to calendar
          </Button>
        ) : null}
        {done && !confirmed ? (
          <View style={{ gap: 8 }}>
            {error ? <Notice tone="error">{error}</Notice> : null}
            <Button icon={Check} onPress={() => void run(() => api.confirmDone(job.id))} loading={pending} loadingText="Saving…" fullWidth testID="job-confirm-done">
              Yes, it&apos;s done
            </Button>
            {!job.complaint && !reporting ? (
              <Button variant="secondary" icon={Flag} onPress={() => setReporting(true)} fullWidth testID="job-report-problem">
                Report a problem
              </Button>
            ) : null}
          </View>
        ) : null}
      </Card>

      {done && !confirmed && (reporting || job.complaint) ? (
        <ComplaintBox job={job} business={business} onJob={onJob} open={reporting} onOpenChange={setReporting} />
      ) : null}

      {!done && appointment?.move ? (
        <MoveNotice
          move={appointment.move}
          hours={appointment.hours}
          me="customer"
          other={business.name}
          onAnswer={async (accept) => onJob(await api.answerNewTime(job.id, { accept, startsAt: appointment.move?.startsAt }))}
        />
      ) : null}

      <BusinessCard job={job} business={business} service={service} />

      <Card style={{ gap: 8 }}>
        <Text size="lg" weight="bold">
          What you agreed
        </Text>
        <Row label={job.listing ? job.listing.name : "Price"} value={job.listing ? listingPrice(job.listing) : "Agreed with you"} tabular />
        {when ? <Row label="Appointment" value={when} /> : null}
        <Text color="inkSoft">You pay {first} directly. LekkerFix doesn&apos;t take payments.</Text>
      </Card>

      {!done ? (
        <BookingChanges
          other={business.name}
          moving={appointment?.move?.by === "customer"}
          onMove={async (input) => onJob(await api.askNewTime(job.id, input))}
          onCancel={async (reason) => onJob(await api.cancelBooking(job.id, reason))}
        />
      ) : null}
    </View>
  );
}

function Row({ label, value, tabular }: { label: string; value: string; tabular?: boolean }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", columnGap: 16 }}>
      <Text color="inkSoft" style={{ flexShrink: 1 }}>
        {label}
      </Text>
      <Text weight="bold" tabular={tabular} style={{ flexShrink: 1 }} align="right">
        {value}
      </Text>
    </View>
  );
}

// The messages with the business the request is with.
export function JobConversation({ job, business, onJob }: { job: CustomerJob; business: JobBusiness; onJob: OnJob }) {
  return (
    <Conversation
      messages={job.messages}
      me="customer"
      otherName={business.name}
      closed={job.status === "cancelled"}
      intro={`Ask ${firstName(business.contactName)} anything, or agree the details. We let them know when you write.`}
      onSend={async (body) => onJob(await api.sendMessage(job.id, body))}
    />
  );
}

const ratingWords = ["", "Poor", "Not great", "OK", "Good", "Excellent"];

// Stars and a few words, once the job is done. They can change it later.
export function ReviewBox({ job, business, onJob }: { job: CustomerJob; business: JobBusiness; onJob: OnJob }) {
  const [editing, setEditing] = useState(!job.review);
  const [rating, setRating] = useState(job.review?.rating ?? 0);
  const [body, setBody] = useState(job.review?.body ?? "");
  const { pending, error, setError, run } = useChange(onJob);

  if (!editing && job.review) {
    return (
      <Card style={{ gap: 10 }} testID="job-review">
        <Heading size="lg">{`Your review of ${business.name}`}</Heading>
        <Stars value={job.review.rating} size={28} />
        {job.review.body ? <Text>“{job.review.body}”</Text> : null}
        <Text color="inkSoft">Thank you. It shows on their profile with your first name.</Text>
        <Button variant="ghost" size="sm" onPress={() => setEditing(true)} style={{ marginLeft: -12 }}>
          Change my review
        </Button>
      </Card>
    );
  }

  async function save() {
    if (!rating) return setError("Choose from 1 to 5 stars.");
    if (await run(() => api.saveReview(job.id, { rating, body: body.trim() }))) setEditing(false);
  }

  return (
    <Card style={{ gap: 14 }} testID="job-review-form">
      <View style={{ gap: 4 }}>
        <Heading size="lg">{`How did ${business.name} do?`}</Heading>
        <Text color="inkSoft">Your review helps others choose. It shows on their profile with your first name.</Text>
      </View>
      <View style={{ gap: 6 }}>
        <Text weight="bold">Your rating</Text>
        <View accessibilityRole="radiogroup" accessibilityLabel="Your rating" style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center" }}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Pressable
              key={n}
              onPress={() => {
                setRating(n);
                setError(null);
              }}
              accessibilityRole="radio"
              accessibilityState={{ selected: rating === n, checked: rating === n }}
              accessibilityLabel={`${n} ${n === 1 ? "star" : "stars"}, ${ratingWords[n]}`}
              style={({ pressed }) => ({ width: 52, height: 52, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.7 : 1 })}
              testID={`review-star-${n}`}
            >
              <Star size={38} strokeWidth={1.75} color={n <= rating ? colors.starEdge : colors.lineStrong} fill={n <= rating ? colors.star : "none"} />
            </Pressable>
          ))}
          {rating > 0 ? (
            <Text weight="bold" style={{ marginLeft: 8 }}>
              {ratingWords[rating]}
            </Text>
          ) : null}
        </View>
      </View>
      <TextField
        label="A few words"
        optional
        value={body}
        onChangeText={setBody}
        maxLength={1000}
        multiline
        placeholder="For example: Arrived on time, fixed it quickly and cleaned up."
        testID="review-body"
      />
      {error ? <Notice tone="error">{error}</Notice> : null}
      <View style={{ gap: 8 }}>
        <Button icon={Star} onPress={() => void save()} loading={pending} loadingText="Saving…" fullWidth testID="review-save">
          {job.review ? "Save my review" : "Post my review"}
        </Button>
        {job.review ? (
          <Button variant="secondary" onPress={() => setEditing(false)} fullWidth>
            Never mind
          </Button>
        ) : null}
      </View>
    </Card>
  );
}

// Tell the LekkerFix team the business didn't do what it should. One per
// request; the team answers within 2 working days.
// open and onOpenChange let "Report a problem" open it from elsewhere.
export function ComplaintBox({
  job,
  business,
  onJob,
  open: shownOpen,
  onOpenChange,
}: {
  job: CustomerJob;
  business: JobBusiness;
  onJob: OnJob;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [ownOpen, setOwnOpen] = useState(false);
  const open = shownOpen ?? ownOpen;
  const setOpen = onOpenChange ?? setOwnOpen;
  const [reason, setReason] = useState<ComplaintReason | null>(null);
  const [details, setDetails] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const complaint = job.complaint;

  if (complaint) {
    const resolved = complaint.status === "resolved";
    return (
      <Card style={{ gap: 8 }} testID="complaint-status">
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Flag size={22} color={colors.brand700} />
          <Text size="lg" weight="bold" style={{ flex: 1 }} accessibilityRole="header">
            Complaint #{complaint.number}: {resolved ? "resolved" : "with our team"}
          </Text>
        </View>
        <Text color="inkSoft">
          {complaintReasonLabel(complaint.reason)}. Logged {formatDate(complaint.createdAt)}.
        </Text>
        {resolved ? (
          <Notice tone="leaf" title="What we did">
            {complaint.note || "Our team has dealt with it."}
          </Notice>
        ) : (
          <Text>{`We'll contact you within 2 working days on ${formatPhone(job.phone)}${job.email ? ` or ${job.email}` : ""}.`}</Text>
        )}
      </Card>
    );
  }

  if (!open) {
    return (
      <View style={{ gap: 2 }}>
        <Text color="inkSoft">Did {business.name} not do what they should?</Text>
        <Button variant="ghost" size="sm" icon={Flag} onPress={() => setOpen(true)} style={{ marginLeft: -12 }} testID="complaint-open">
          Log a complaint
        </Button>
      </View>
    );
  }

  async function pick(source: "camera" | "library") {
    setAdding(true);
    setPhotoError(null);
    const added = await addPhotos(source, MAX_COMPLAINT_PHOTOS - photos.length);
    setAdding(false);
    if (added.photos.length) setPhotos((p) => [...p, ...added.photos].slice(0, MAX_COMPLAINT_PHOTOS));
    if (added.error) setPhotoError(added.error);
  }

  async function send() {
    const missing: Record<string, string> = {};
    if (!reason) missing.reason = "Choose what went wrong.";
    if (details.trim().length < 10) missing.details = "Tell us a little more about what happened.";
    setFields(missing);
    if (Object.keys(missing).length || !reason) return;
    setError(null);
    setPending(true);
    try {
      onJob(await api.logComplaint(job.id, { reason, details: details.trim(), photos }));
    } catch (e) {
      setFields(fieldErrors(e));
      setError(errorMessage(e));
    } finally {
      setPending(false);
    }
  }

  return (
    <Card style={{ gap: 16, borderWidth: 2, borderColor: colors.brand600 }} testID="complaint-form">
      <View style={{ gap: 4 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Flag size={22} color={colors.brand700} />
          <Text size="lg" weight="bold" style={{ flex: 1 }} accessibilityRole="header">
            Log a complaint about {business.name}
          </Text>
        </View>
        <Text color="inkSoft">
          It goes to the LekkerFix team, not to {business.name}. We look into every complaint and contact you within 2 working days.
        </Text>
      </View>
      <View style={{ gap: 8 }}>
        <Text weight="bold">What went wrong?</Text>
        <View accessibilityRole="radiogroup" style={{ gap: 8 }}>
          {complaintReasons.map((r) => (
            <Choice key={r.value} selected={reason === r.value} onPress={() => setReason(r.value)} title={r.label} />
          ))}
        </View>
        <FieldError error={fields.reason} />
      </View>
      <TextField
        label="Tell us what happened"
        value={details}
        onChangeText={setDetails}
        maxLength={2000}
        multiline
        error={fields.details}
        placeholder="For example: We agreed on Tuesday at 9:00. Nobody came and they don't answer the phone."
        testID="complaint-details"
      />
      <View style={{ gap: 8 }}>
        <Text weight="bold">
          Photos <Text color="inkSoft">(optional, up to {MAX_COMPLAINT_PHOTOS})</Text>
        </Text>
        {photos.length ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
            {photos.map((src, i) => (
              <View key={i}>
                <Image source={{ uri: src }} style={{ width: 88, height: 88, borderRadius: radii.input, borderWidth: 1, borderColor: colors.line }} />
                <Button variant="ghost" size="sm" icon={X} onPress={() => setPhotos((p) => p.filter((_, j) => j !== i))} accessibilityLabel={`Remove photo ${i + 1}`}>
                  Remove
                </Button>
              </View>
            ))}
          </View>
        ) : null}
        {photos.length < MAX_COMPLAINT_PHOTOS ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <Button variant="secondary" size="sm" icon={Camera} onPress={() => void pick("camera")} loading={adding}>
              Take a photo
            </Button>
            <Button variant="secondary" size="sm" icon={Images} onPress={() => void pick("library")} disabled={adding}>
              Choose photos
            </Button>
          </View>
        ) : null}
        <FieldError error={photoError ?? fields.photos} />
      </View>
      {error ? <Notice tone="error">{error}</Notice> : null}
      <View style={{ gap: 8 }}>
        <Button onPress={() => void send()} loading={pending} loadingText="Sending…" fullWidth testID="complaint-submit">
          Send to the LekkerFix team
        </Button>
        <Button variant="secondary" onPress={() => setOpen(false)} fullWidth>
          Never mind
        </Button>
      </View>
    </Card>
  );
}

// What was asked for: the booking, the details, where, when and photos.
export function Summary({ job, service }: { job: CustomerJob; service?: Service }) {
  const [viewing, setViewing] = useState<number | null>(null);
  const booking = service?.booking ?? "callout";
  return (
    <View style={{ gap: 12 }}>
      <Heading size="xl">What you asked for</Heading>
      <Card style={{ gap: 12 }} testID="job-summary">
        {job.listing ? (
          <Text>
            Booking <Text weight="bold">{job.listing.name}</Text> at{" "}
            <Text weight="bold" tabular>
              {listingPrice(job.listing)}
            </Text>
            {job.business ? ` with ${job.business.name}` : ""}
          </Text>
        ) : null}
        {job.description ? <Text>{job.description}</Text> : null}
        <View style={{ gap: 8 }}>
          <IconLine icon={MapPin}>{[job.address, job.location.label].filter(Boolean).join(", ")}</IconLine>
          {job.urgency !== "emergency" ? (
            <IconLine icon={CalendarClock}>
              {whenText(job, booking)}
              {booking === "quote" && !job.listing ? ". Final price agreed with you" : ""}
            </IconLine>
          ) : null}
          <IconLine icon={Clock}>Sent {formatDateTime(job.createdAt)}</IconLine>
        </View>
        {job.photos.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {job.photos.map((src, i) => (
              <Pressable key={i} onPress={() => setViewing(i)} accessibilityRole="imagebutton" accessibilityLabel={`Photo ${i + 1}, open`}>
                <Image source={{ uri: src }} style={{ width: 88, height: 88, borderRadius: radii.input, backgroundColor: colors.canvas }} />
              </Pressable>
            ))}
          </ScrollView>
        ) : null}
      </Card>
      <PhotoViewer photos={job.photos} index={viewing} onClose={() => setViewing(null)} />
    </View>
  );
}

// A photo filling the screen, with buttons between them.
function PhotoViewer({ photos, index, onClose }: { photos: string[]; index: number | null; onClose: () => void }) {
  const [shown, setShown] = useState(0);
  const [opened, setOpened] = useState<number | null>(null);
  if (opened !== index) {
    setOpened(index);
    if (index !== null) setShown(index);
  }
  const src = index === null ? undefined : photos[shown];
  return (
    <Modal visible={index !== null} onRequestClose={onClose} animationType="fade" statusBarTranslucent navigationBarTranslucent>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.black }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 8 }}>
          <Text style={{ color: colors.white, paddingLeft: 8 }}>
            Photo {shown + 1} of {photos.length}
          </Text>
          <Button variant="outlineLight" size="sm" icon={X} onPress={onClose}>
            Close
          </Button>
        </View>
        {src ? <Image source={{ uri: src }} resizeMode="contain" style={{ flex: 1 }} accessibilityLabel={`Photo ${shown + 1}`} /> : null}
        {photos.length > 1 ? (
          <View style={{ flexDirection: "row", justifyContent: "center", gap: 12, padding: 16 }}>
            <Button size="sm" variant="light" disabled={shown === 0} onPress={() => setShown((i) => Math.max(0, i - 1))}>
              Previous
            </Button>
            <Button size="sm" variant="light" disabled={shown >= photos.length - 1} onPress={() => setShown((i) => Math.min(photos.length - 1, i + 1))}>
              Next
            </Button>
          </View>
        ) : null}
      </SafeAreaView>
    </Modal>
  );
}

export function Cancelled({ job }: { job: CustomerJob }) {
  const name = job.business?.name ?? "The business";
  return (
    <Card style={{ alignItems: "center", gap: 8, padding: 24 }} testID="job-cancelled">
      <Text size="xl" weight="bold" align="center" accessibilityRole="header">
        {job.cancelledBy === "business"
          ? `${name} cancelled the appointment`
          : job.cancelledBy === "customer" && job.cancelReason
            ? "You cancelled this job"
            : job.cancelledBy === "customer" || !job.cancelledBy
              ? "You cancelled this request"
              : "This request was cancelled"}
      </Text>
      {job.cancelReason ? <Text align="center">Reason: “{job.cancelReason}”</Text> : null}
      <Text color="inkSoft" align="center">
        {job.cancelledBy === "business" ? "Sorry about that. Send a new request and choose another business." : "Businesses can no longer see it."}
      </Text>
      <Button size="lg" onPress={() => router.push(requestHref())} style={{ alignSelf: "center", marginTop: 8 }} testID="job-ask-again">
        Ask for help again
      </Button>
    </Card>
  );
}

// How to get back to this request: saved in the account, on this phone, or
// by its private link (which also opens it on the website).
export function KeepRequest({
  job,
  fresh,
  onPhone,
  state,
  saving,
  saveError,
  onKeep,
  onSaveToAccount,
}: {
  job: CustomerJob;
  fresh: boolean;
  // In My requests on this phone.
  onPhone: boolean;
  state: KeepState;
  saving: boolean;
  saveError: string | null;
  onKeep: () => void;
  onSaveToAccount: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const url = siteUrl(jobHref(job.id));

  async function copy() {
    try {
      await Clipboard.setStringAsync(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      showMessage("We couldn't copy the link", url);
    }
  }

  const linkButtons = (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      <Button size="sm" variant="secondary" icon={copied ? Check : Copy} onPress={copy} testID="job-copy-link">
        {copied ? "Copied" : "Copy link"}
      </Button>
      {Platform.OS !== "web" ? (
        <Button size="sm" variant="secondary" icon={Share2} onPress={() => void Share.share({ message: url }).catch(() => {})}>
          Share
        </Button>
      ) : null}
    </View>
  );

  return (
    <View style={{ gap: 12 }}>
      <Heading size="xl">Keep this request</Heading>
      {state === "yours" ? (
        <Notice tone="leaf" testID="job-in-account">
          Saved in your account. Find it any time under My requests.
        </Notice>
      ) : state === "can-save" ? (
        <Card tone="peach" style={{ gap: 12 }}>
          <Text>Save it to your account to see it on any device, under My requests.</Text>
          <Button onPress={onSaveToAccount} loading={saving} loadingText="Saving…" testID="job-save-account">
            Save to my account
          </Button>
          {saveError ? <Notice tone="error">{saveError}</Notice> : null}
        </Card>
      ) : null}
      {state === "guest" ? (
        <Card tone="peach" style={{ gap: 12 }} testID="job-account-offer">
          <Text size="lg" weight="bold">
            Want all your requests in one place?
          </Text>
          <Text>Sign up as a Customer and this request is saved to your account. You don&apos;t need an account to ask for help.</Text>
          <Button variant={fresh ? "primary" : "secondary"} onPress={() => router.push(customerHref.signup(job.id))} testID="job-signup">
            Sign up as a Customer
          </Button>
        </Card>
      ) : null}
      <Card style={{ gap: 12 }} testID="job-save-link">
        <Text color="inkSoft">
          {onPhone
            ? "It's in My requests on this phone. Its link is your private way back from anywhere, and anyone with it can see this request."
            : "Keep this request's link. It's your private way back to your messages and request, and anyone with it can see this request."}
        </Text>
        <Text selectable size="sm" style={{ borderRadius: radii.input, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: colors.canvas }}>
          {url}
        </Text>
        {linkButtons}
        {!onPhone && state !== "can-save" ? (
          <Button variant="secondary" onPress={onKeep} testID="job-keep">
            Keep in My requests
          </Button>
        ) : null}
      </Card>
    </View>
  );
}
