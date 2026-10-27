// A customer's request with its quotes, like the website's
// src/app/jobs/[id]/job-view.tsx. The page leads with how it stands (the
// status, then the quotes, the booking or the cancellation), then what was
// asked for, then how to keep the request: in the account, on this phone
// or by its private link.
import { useState } from "react";
import { Image, Linking, Modal, Platform, Pressable, ScrollView, Share, View } from "react-native";
import { router } from "expo-router";
import * as Clipboard from "expo-clipboard";
import { SafeAreaView } from "react-native-safe-area-context";
import { CalendarClock, CalendarCheck, CalendarPlus, Check, Clock, Copy, MapPin, MessageCircle, Phone, Share2, Users, X } from "lucide-react-native";
import { appointmentText, googleCalendarUrl } from "@shared/appointments";
import { proNoun } from "@shared/data";
import { formatDate, formatDateTime, frequencyLabel, urgencyLabel, whenText } from "@shared/jobs";
import { distanceKm } from "@shared/places";
import { listingPrice, quotePrice, quoteTypeLabels } from "@shared/prices";
import type { CustomerJob, Service } from "@shared/types";
import { BookingChanges, MoveNotice } from "@/components/appointments/booking-changes";
import { Avatar, Badge, Button, Card, Heading, JobStatusBadge, Notice, Text, VerifiedBadges, showMessage } from "@/components/ui";
import { api } from "@/lib/api";
import { siteUrl } from "@/lib/env";
import { customerHref, jobHref, proHref, requestHref } from "@/lib/routes";
import { colors, radii } from "@/lib/theme";
import { formatKm, yearsText } from "./pro-card";
import { IconLine, firstName } from "./parts";

export type JobQuote = CustomerJob["quotes"][number];

// How the page offers to keep the request (see RequestSaveState in
// @shared/types): in the signed-in customer's account, can be saved to it,
// a guest, or nothing to say about accounts (a business or admin).
export type KeepState = "yours" | "can-save" | "guest" | null;

// The country code for WhatsApp links to local numbers ("082..." is
// "2782..."). It follows the launch market in @shared/config.
const COUNTRY_CODE = "27";

function dialable(phone: string) {
  return phone.replace(/[^\d+]/g, "");
}

// A local or international number as WhatsApp wants it: digits only,
// starting with the country code.
function whatsappNumber(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (phone.trim().startsWith("+")) return digits;
  if (digits.startsWith("00")) return digits.slice(2);
  if (digits.startsWith("0")) return `${COUNTRY_CODE}${digits.slice(1)}`;
  return digits;
}

async function open(url: string, fallback: string) {
  try {
    await Linking.openURL(url);
  } catch {
    showMessage("We couldn't open that", fallback);
  }
}

function sentQuotes(job: CustomerJob) {
  return job.quotes.filter((q) => q.status === "sent");
}

// The top of the page: "Request #1006 sent" right after sending, the
// status badge, the title and one line about it.
export function JobHeader({ job, service, fresh }: { job: CustomerJob; service?: Service; fresh: boolean }) {
  const extra = job.urgency === "emergency" ? null : job.visit ? frequencyLabel(job.visit.frequency) : urgencyLabel(job.urgency);
  return (
    <View style={{ gap: 12 }}>
      {fresh ? (
        <Notice tone="success" title={`Request #${job.number} sent`} testID="job-sent">
          Businesses nearby can see it now. Their quotes appear on this page.
        </Notice>
      ) : null}
      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <JobStatusBadge status={job.status} quotes={sentQuotes(job).length} testID="job-status" />
          {job.urgency === "emergency" ? <Badge tone="emergency">Emergency</Badge> : extra ? <Badge tone="neutral">{extra}</Badge> : null}
        </View>
        <Text size="2xl" weight="bold" tracking="tight" accessibilityRole="header">
          {job.title}
        </Text>
        <Text color="inkSoft">
          Request #{job.number} · {service?.name ?? "Home service"} · Sent {formatDate(job.createdAt)}
        </Text>
      </View>
    </View>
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
            {job.requested ? ` with ${job.requested.name}` : ""}
          </Text>
        ) : null}
        {job.description ? <Text>{job.description}</Text> : null}
        <View style={{ gap: 8 }}>
          <IconLine icon={MapPin}>{[job.address, job.location.label].filter(Boolean).join(", ")}</IconLine>
          {job.urgency !== "emergency" ? (
            <IconLine icon={CalendarClock}>
              {whenText(job, booking)}
              {booking === "quote" && !job.listing ? ". Final price confirmed on site" : ""}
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

// An open request: the quotes as they come in, and who it was sent to.
export function Offers({
  job,
  service,
  pending,
  accepting,
  error,
  onAccept,
  onAskEveryone,
}: {
  job: CustomerJob;
  service?: Service;
  pending: boolean;
  // The quote being accepted right now.
  accepting: string | null;
  error: string | null;
  onAccept: (quote: JobQuote) => void;
  onAskEveryone: () => void;
}) {
  const plural = proNoun(service, true);
  const quotes = sentQuotes(job);
  const requested = job.requested;

  const waiting = requested
    ? job.listing
      ? `Waiting for ${requested.name} to confirm a day and time. You'll see it here, and then you confirm.`
      : `Sent to ${requested.name} only. You'll see their reply here.`
    : job.requestedGone
      ? `The pro you asked is no longer on LekkerFix. Ask other ${plural} instead.`
      : job.matching > 0
        ? `Sent to ${job.matching} ${job.matching === 1 ? proNoun(service) : plural} near you. Quotes appear here as they come in.`
        : `No ${plural} cover your area for this yet. Your request stays open, and new ${plural} who join will see it.`;

  const heading =
    requested && job.listing
      ? `Reply from ${requested.name}`
      : quotes.length === 0
        ? "Waiting for quotes"
        : quotes.length === 1
          ? "1 quote to compare"
          : `${quotes.length} quotes to compare`;

  return (
    <View style={{ gap: 16 }} testID="job-offers">
      <View style={{ gap: 4 }}>
        <Heading size="xl">{heading}</Heading>
        {quotes.length > 0 ? (
          <Text color="inkSoft">Each one says when they can come. Accept one to book that time. You pay the business directly.</Text>
        ) : null}
      </View>

      {job.declinedBy.length > 0 ? (
        <Notice tone="sand" title={`${job.declinedBy.join(" and ")} can't take this job`}>
          {`We've sent your request to other ${plural} near you instead.`}
        </Notice>
      ) : null}

      {error ? <Notice tone="error">{error}</Notice> : null}

      {quotes.map((q) => (
        <QuoteCard key={q.id} job={job} quote={q} pending={pending} busy={accepting === q.id} onAccept={() => onAccept(q)} />
      ))}

      <Card tone="sand">
        <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
          <View style={{ paddingTop: 2 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Clock size={22} color={colors.inkSoft} />
          </View>
          <Text style={{ flex: 1 }} testID="job-waiting">
            {waiting} This page updates by itself.
          </Text>
        </View>
      </Card>

      {requested || job.requestedGone ? (
        <Button variant="secondary" icon={Users} onPress={onAskEveryone} disabled={pending} fullWidth testID="job-ask-everyone">
          {`Ask other ${plural} too`}
        </Button>
      ) : null}
    </View>
  );
}

function kmFrom(job: CustomerJob, quote: JobQuote) {
  const { lat, lng } = job.location;
  const b = quote.business;
  if (lat === undefined || lng === undefined || b.lat === null || b.lng === null) return undefined;
  return distanceKm({ lat, lng }, { lat: b.lat, lng: b.lng });
}

function QuoteCard({
  job,
  quote,
  pending,
  busy,
  onAccept,
}: {
  job: CustomerJob;
  quote: JobQuote;
  pending: boolean;
  busy: boolean;
  onAccept: () => void;
}) {
  const { business } = quote;
  const km = kmFrom(job, quote);
  return (
    <Card panel style={{ gap: 14 }} testID={`quote-${quote.id}`}>
      <View style={{ flexDirection: "row", gap: 12 }}>
        <Avatar name={business.name} color={business.color} size={48} />
        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
          <Text size="lg" weight="bold">
            {business.name}
          </Text>
          <Text color="inkSoft">
            {business.contactName}
            {business.yearsExperience ? ` · ${yearsText(business.yearsExperience)}` : ""}
          </Text>
          <IconLine icon={MapPin}>{km !== undefined ? `${business.base}, ${formatKm(km)} away` : `Based in ${business.base}`}</IconLine>
          <VerifiedBadges business={business} compact />
        </View>
      </View>

      <View style={{ borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12, gap: 2 }}>
        <Text color="inkSoft">{quoteTypeLabels[quote.priceType]}</Text>
        <Text size="3xl" weight="bold" tabular testID={`quote-${quote.id}-price`}>
          {quotePrice(quote)}
        </Text>
        {quote.priceType === "callout" ? <Text color="inkSoft">The call-out fee. Labour and parts are quoted on site.</Text> : null}
        {quote.priceType === "estimate" ? <Text color="inkSoft">An estimate. The final price is agreed with you before work starts.</Text> : null}
        {!quote.startsAt && quote.available ? (
          <View style={{ marginTop: 6 }}>
            <IconLine icon={Clock} color="ink">
              {quote.available}
            </IconLine>
          </View>
        ) : null}
      </View>

      {quote.startsAt ? (
        <Card tone="leaf" style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }} testID={`quote-${quote.id}-time`}>
          <View style={{ paddingTop: 2 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <CalendarClock size={22} color={colors.success} />
          </View>
          <Text weight="bold" color="successInk" style={{ flex: 1 }}>
            Can come {appointmentText(quote.startsAt, quote.hours)}
          </Text>
        </Card>
      ) : null}

      {quote.message ? (
        <Card tone="canvas" style={{ borderWidth: 0 }}>
          <Text>“{quote.message}”</Text>
        </Card>
      ) : null}

      <View style={{ gap: 8 }}>
        <Button size="lg" onPress={onAccept} loading={busy} disabled={pending && !busy} loadingText="Booking…" fullWidth testID={`quote-${quote.id}-accept`}>
          {quote.startsAt ? "Accept this time and book" : "Accept and book"}
        </Button>
        {business.listed ? (
          <Button variant="ghost" size="sm" fullWidth onPress={() => router.push(proHref(business.slug))} testID={`quote-${quote.id}-profile`}>
            {`See ${business.name}'s profile`}
          </Button>
        ) : null}
      </View>
    </Card>
  );
}

export function Booked({
  job,
  service,
  quote,
  onJob,
}: {
  job: CustomerJob;
  service?: Service;
  quote: JobQuote;
  // Shows the request as a change left it.
  onJob: (job: CustomerJob) => void;
}) {
  const { business } = quote;
  const first = firstName(business.contactName);
  const done = job.status === "done";
  const appointment = job.appointment;
  const startsAt = appointment?.startsAt ?? null;
  const when = startsAt ? appointmentText(startsAt, appointment?.hours) : null;
  const stages = ["Asked", "Confirmed", "Done"];
  const current = done ? 3 : 2;
  return (
    <View style={{ gap: 16 }} testID="job-booked">
      <Card tone="leaf" style={{ gap: 12, padding: 20 }}>
        <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ paddingTop: 2 }}>
            <CalendarCheck size={28} color={colors.success} />
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text size="xl" weight="bold" color="successInk" accessibilityRole="header">
              {done ? `${business.name} marked this job as done` : when ? `Confirmed: ${when}` : `You're booked with ${business.name}`}
            </Text>
            <Text color="successInk">
              {done
                ? `Something not right? Call ${first} on the number below.`
                : when
                  ? `${business.name} is coming then. ${first} has your number and address.`
                  : `${first} has your number and address, and will call you on ${job.phone} to confirm the time.`}
            </Text>
          </View>
        </View>
        {quote.phone ? (
          <View style={{ gap: 8 }}>
            <Button
              size="lg"
              icon={Phone}
              fullWidth
              onPress={() => open(`tel:${dialable(quote.phone!)}`, quote.phone!)}
              accessibilityLabel={`Call ${first} on ${quote.phone}`}
              testID="job-call"
            >
              {`Call ${quote.phone}`}
            </Button>
            <Button
              variant="secondary"
              icon={MessageCircle}
              fullWidth
              onPress={() => open(`https://wa.me/${whatsappNumber(quote.phone!)}`, quote.phone!)}
              accessibilityLabel={`WhatsApp ${first}`}
              testID="job-whatsapp"
            >
              WhatsApp
            </Button>
          </View>
        ) : null}
        {!done && startsAt ? (
          <Button
            variant="secondary"
            icon={CalendarPlus}
            fullWidth
            onPress={() =>
              open(
                googleCalendarUrl({
                  uid: job.id,
                  title: `${business.name}: ${job.title}`,
                  startsAt,
                  hours: appointment?.hours ?? null,
                  details: `${business.contactName}${quote.phone ? `, ${quote.phone}` : ""}. LekkerFix request #${job.number}.`,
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
      </Card>

      {!done && appointment?.move ? (
        <MoveNotice
          move={appointment.move}
          hours={appointment.hours}
          me="customer"
          other={business.name}
          onAnswer={async (accept) => onJob(await api.answerNewTime(job.id, { accept, startsAt: appointment.move?.startsAt }))}
        />
      ) : null}

      <Card style={{ flexDirection: "row", paddingVertical: 16 }} accessibilityLabel={`Step ${Math.min(current, 3)} of 3: ${done ? "done" : "booked"}`}>
        {stages.map((s, i) => {
          const reached = i < current;
          return (
            <View key={s} style={{ flex: 1, alignItems: "center", gap: 6 }}>
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: reached ? colors.success : colors.white,
                  borderWidth: reached ? 0 : 2,
                  borderColor: colors.lineStrong,
                }}
              >
                {reached ? (
                  <Check size={20} color={colors.white} strokeWidth={3} />
                ) : (
                  <Text weight="bold" color="inkSoft">
                    {i + 1}
                  </Text>
                )}
              </View>
              <Text weight={i === current - 1 ? "bold" : "normal"} color={reached ? "ink" : "inkSoft"} align="center">
                {s}
              </Text>
            </View>
          );
        })}
      </Card>

      <Card style={{ gap: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Avatar name={business.name} color={business.color} size={48} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text size="lg" weight="bold">
              {business.name}
            </Text>
            <Text color="inkSoft">
              {business.contactName} · {service?.pro ?? "Pro"}
            </Text>
          </View>
        </View>
        <View style={{ borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12, gap: 8 }}>
          <Text weight="bold">What you agreed</Text>
          <Row label={quoteTypeLabels[quote.priceType]} value={quotePrice(quote)} tabular />
          {when || quote.available ? <Row label="When" value={when ?? quote.available} /> : null}
          {quote.message ? <Text color="inkSoft">“{quote.message}”</Text> : null}
          <Text color="inkSoft">You pay {first} directly. LekkerFix doesn&apos;t take payments.</Text>
        </View>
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
      <Text color="inkSoft">{label}</Text>
      <Text weight="bold" tabular={tabular} style={{ flexShrink: 1 }} align="right">
        {value}
      </Text>
    </View>
  );
}

export function Cancelled({ job }: { job: CustomerJob }) {
  const booked = job.quotes.find((q) => q.status === "accepted");
  return (
    <Card style={{ alignItems: "center", gap: 8, padding: 24 }} testID="job-cancelled">
      <Text size="xl" weight="bold" align="center" accessibilityRole="header">
        {job.cancelledBy === "business"
          ? `${booked?.business.name ?? "The business"} cancelled the appointment`
          : !booked
            ? "You cancelled this request"
            : job.cancelledBy === "customer"
              ? "You cancelled the appointment"
              : "This appointment was cancelled"}
      </Text>
      {job.cancelReason ? <Text align="center">Reason: “{job.cancelReason}”</Text> : null}
      <Text color="inkSoft" align="center">
        {job.cancelledBy === "business"
          ? "Sorry about that. Send a new request and other businesses can quote."
          : "Businesses can no longer see it or send quotes."}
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
            : "Keep this request's link. It's your private way back to see quotes and book, and anyone with it can see this request."}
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
