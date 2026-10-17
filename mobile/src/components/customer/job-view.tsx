// A customer's request with its quotes, like the website's
// src/app/jobs/[id]/job-view.tsx: what was asked, the quotes as they come
// in, booking one, and the booked pro's number.
import { useState } from "react";
import { ActivityIndicator, Image, Linking, Modal, Platform, Pressable, ScrollView, Share, View } from "react-native";
import { router } from "expo-router";
import * as Clipboard from "expo-clipboard";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  CalendarClock,
  Check,
  Clock,
  Copy,
  Link2,
  MapPin,
  MessageCircle,
  Phone,
  Share2,
  Siren,
  Users,
  X,
} from "lucide-react-native";
import { proNoun } from "@shared/data";
import { formatDateTime, frequencyLabel, jobStatusLabels, urgencyLabel, whenText } from "@shared/jobs";
import { distanceKm } from "@shared/places";
import { listingPrice, quotePrice, quoteTypeLabels } from "@shared/prices";
import type { CustomerJob, Service } from "@shared/types";
import { Avatar, Badge, Button, Notice, Text, VerifiedBadges, showMessage, type BadgeTone } from "@/components/ui";
import { siteUrl } from "@/lib/env";
import { jobHref, proHref, requestHref } from "@/lib/routes";
import { colors, radii } from "@/lib/theme";
import { formatKm } from "./pro-card";
import { IconLine } from "./parts";

export type JobQuote = CustomerJob["quotes"][number];

// The country code for WhatsApp links to local numbers ("082..." is
// "2782..."). It follows the launch market in @shared/config.
const COUNTRY_CODE = "27";

export const statusTones: Record<CustomerJob["status"], BadgeTone> = {
  open: "warning",
  booked: "success",
  done: "neutral",
  cancelled: "neutral",
};

function firstName(name: string) {
  return name.trim().split(/\s+/)[0] ?? name;
}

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

function card(extra?: object) {
  return { gap: 12, borderRadius: radii["3xl"], borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, padding: 20, ...extra };
}

// Customers don't have accounts, so the request's link is how they get
// back to it from another phone or the website.
export function SaveLink({
  job,
  fresh,
  saved,
  onSave,
}: {
  job: CustomerJob;
  fresh: boolean;
  saved: boolean;
  onSave: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const url = siteUrl(jobHref(job.id));
  const tint = fresh ? colors.white : colors.inkSoft;

  async function copy() {
    try {
      await Clipboard.setStringAsync(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      showMessage("We couldn't copy the link", url);
    }
  }

  return (
    <View style={card(fresh ? { backgroundColor: colors.emerald600, borderColor: colors.emerald600 } : undefined)} testID="job-save-link">
      {fresh ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Check size={20} color={colors.white} />
          <Text size="lg" weight="semibold" style={{ color: colors.white }} testID="job-sent">
            Request #{job.number} sent
          </Text>
        </View>
      ) : null}
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
        <View style={{ paddingTop: 2 }}>
          <Link2 size={16} color={tint} />
        </View>
        <Text size="sm" style={{ flex: 1, color: fresh ? "rgba(255, 255, 255, 0.9)" : colors.inkSoft }}>
          {saved
            ? "It's saved in My requests on this phone. Its link is your private way back from anywhere, and anyone with it can see this request."
            : "Save this request's link. It's your private way back to see quotes and book, and anyone with it can see this request."}
        </Text>
      </View>
      <Text
        size="xs"
        numberOfLines={1}
        selectable
        style={{ borderRadius: radii.xl, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: fresh ? "rgba(255, 255, 255, 0.15)" : colors.canvas, color: fresh ? colors.white : colors.ink }}
      >
        {url}
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <Button size="sm" variant="secondary" icon={copied ? Check : Copy} onPress={copy} testID="job-copy-link">
          {copied ? "Copied" : "Copy link"}
        </Button>
        {Platform.OS !== "web" ? (
          <Button size="sm" variant="secondary" icon={Share2} onPress={() => void Share.share({ message: url }).catch(() => {})}>
            Share
          </Button>
        ) : null}
        {!saved ? (
          <Button size="sm" variant="secondary" onPress={onSave} testID="job-keep">
            Keep in My requests
          </Button>
        ) : null}
      </View>
    </View>
  );
}

export function Summary({ job, service }: { job: CustomerJob; service?: Service }) {
  const [viewing, setViewing] = useState<number | null>(null);
  const badge = job.visit ? frequencyLabel(job.visit.frequency) : urgencyLabel(job.urgency);
  const booking = service?.booking ?? "callout";
  return (
    <View style={card()} testID="job-summary">
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
        <Text size="sm" color="inkSoft">
          Request #{job.number} · {service?.name ?? "Home service"}
        </Text>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        <Badge tone={statusTones[job.status]}>
          {jobStatusLabels[job.status]}
        </Badge>
        {job.urgency === "emergency" ? (
          <Badge tone="danger" icon={Siren}>
            Emergency
          </Badge>
        ) : badge ? (
          <Badge>{badge}</Badge>
        ) : null}
      </View>
      <Text size="2xl" weight="semibold" tracking="tight" accessibilityRole="header">
        {job.title}
      </Text>
      {job.listing ? (
        <Text size="sm">
          Booking <Text size="sm" weight="medium">{job.listing.name}</Text> at {listingPrice(job.listing)}
          {job.requested ? ` with ${job.requested.name}` : ""}
        </Text>
      ) : null}
      {job.description ? <Text color="inkSoft">{job.description}</Text> : null}
      <View style={{ gap: 6 }}>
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
              <Image source={{ uri: src }} style={{ width: 80, height: 80, borderRadius: radii.xl, backgroundColor: colors.canvas }} />
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
      <PhotoViewer photos={job.photos} index={viewing} onClose={() => setViewing(null)} />
    </View>
  );
}

// A photo filling the screen, with arrows between them.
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
          <Text size="sm" style={{ color: colors.white, paddingLeft: 8 }}>
            Photo {shown + 1} of {photos.length}
          </Text>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" style={{ width: 48, height: 48, alignItems: "center", justifyContent: "center" }}>
            <X size={24} color={colors.white} />
          </Pressable>
        </View>
        {src ? <Image source={{ uri: src }} resizeMode="contain" style={{ flex: 1 }} accessibilityLabel={`Photo ${shown + 1}`} /> : null}
        {photos.length > 1 ? (
          <View style={{ flexDirection: "row", justifyContent: "center", gap: 12, padding: 16 }}>
            <Button size="sm" variant="secondary" disabled={shown === 0} onPress={() => setShown((i) => Math.max(0, i - 1))}>
              Previous
            </Button>
            <Button size="sm" variant="secondary" disabled={shown >= photos.length - 1} onPress={() => setShown((i) => Math.min(photos.length - 1, i + 1))}>
              Next
            </Button>
          </View>
        ) : null}
      </SafeAreaView>
    </Modal>
  );
}

export function Offers({
  job,
  service,
  pending,
  accepting,
  error,
  onAccept,
  onAskEveryone,
  onCancel,
}: {
  job: CustomerJob;
  service?: Service;
  pending: boolean;
  // The quote being accepted right now.
  accepting: string | null;
  error: string | null;
  onAccept: (quote: JobQuote) => void;
  onAskEveryone: () => void;
  onCancel: () => void;
}) {
  const plural = proNoun(service, true);
  const quotes = job.quotes.filter((q) => q.status === "sent");
  const requested = job.requested;

  const waiting = requested
    ? `Sent to ${requested.name} only. You'll see their reply here.`
    : job.requestedGone
      ? `The pro you asked is no longer on LekkerFix. Ask other ${plural} instead.`
      : job.matching > 0
        ? `Sent to ${job.matching} ${job.matching === 1 ? proNoun(service) : plural} near you. Quotes appear here as they come in.`
        : `No ${plural} cover your area for this yet. Your request stays open, and new ${plural} who join will see it.`;

  return (
    <View style={{ gap: 16 }} testID="job-offers">
      <View style={{ gap: 2 }}>
        <Text size="xl" weight="semibold" accessibilityRole="header">
          {requested && job.listing ? `Reply from ${requested.name}` : `Quotes (${quotes.length})`}
        </Text>
        {quotes.length > 0 ? (
          <Text size="sm" color="inkSoft">
            Accept one to book. You pay the pro directly.
          </Text>
        ) : null}
      </View>

      {error ? <Notice tone="error">{error}</Notice> : null}

      {quotes.map((q) => (
        <QuoteCard key={q.id} job={job} quote={q} pending={pending} busy={accepting === q.id} onAccept={() => onAccept(q)} />
      ))}

      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12, borderRadius: radii["2xl"], borderWidth: 1, borderStyle: "dashed", borderColor: colors.line, padding: 16 }}>
        <ActivityIndicator size="small" color={colors.brand500} />
        <Text size="sm" color="inkSoft" style={{ flex: 1 }} testID="job-waiting">
          {waiting} This page updates by itself.
        </Text>
      </View>

      <View style={{ gap: 8 }}>
        {requested || job.requestedGone ? (
          <Button variant="secondary" icon={Users} onPress={onAskEveryone} disabled={pending} fullWidth testID="job-ask-everyone">
            {`Ask other ${plural} too`}
          </Button>
        ) : null}
        <Button variant="ghost" onPress={onCancel} disabled={pending} fullWidth testID="job-cancel" style={{ minHeight: 44 }}>
          Cancel request
        </Button>
      </View>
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
    <View style={card()} testID={`quote-${quote.id}`}>
      <View style={{ flexDirection: "row", gap: 12 }}>
        <Avatar name={business.name} color={business.color} size={48} />
        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
          {business.listed ? (
            <Pressable onPress={() => router.push(proHref(business.slug))} accessibilityRole="link" hitSlop={4}>
              <Text size="lg" weight="semibold" style={{ textDecorationLine: "underline", textDecorationColor: colors.line }}>
                {business.name}
              </Text>
            </Pressable>
          ) : (
            <Text size="lg" weight="semibold">
              {business.name}
            </Text>
          )}
          <Text size="sm" color="inkSoft">
            {business.contactName}
            {business.yearsExperience ? ` · ${business.yearsExperience} years experience` : ""}
          </Text>
          <IconLine icon={MapPin}>{km !== undefined ? `${business.base}, ${formatKm(km)} away` : `Based in ${business.base}`}</IconLine>
          <VerifiedBadges business={business} compact />
        </View>
      </View>

      <View style={{ borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12, gap: 2 }}>
        <Text size="xs" color="inkSoft">
          {quoteTypeLabels[quote.priceType]}
        </Text>
        <Text size="2xl" weight="semibold" testID={`quote-${quote.id}-price`}>
          {quotePrice(quote)}
        </Text>
        {quote.available ? <IconLine icon={Clock}>{quote.available}</IconLine> : null}
      </View>

      {quote.message ? (
        <View style={{ borderRadius: radii["2xl"], backgroundColor: colors.canvas, padding: 14 }}>
          <Text size="sm">“{quote.message}”</Text>
        </View>
      ) : null}
      {quote.priceType === "callout" ? (
        <Text size="xs" color="inkSoft">
          This is the call-out fee. Labour and parts are quoted on site.
        </Text>
      ) : null}
      {quote.priceType === "estimate" ? (
        <Text size="xs" color="inkSoft">
          An estimate. The final price is agreed with you before work starts.
        </Text>
      ) : null}

      <Button variant="brand" onPress={onAccept} loading={busy} disabled={pending} loadingText="Booking..." fullWidth testID={`quote-${quote.id}-accept`}>
        Accept and book
      </Button>
    </View>
  );
}

export function Booked({ job, service, quote }: { job: CustomerJob; service?: Service; quote: JobQuote }) {
  const { business } = quote;
  const first = firstName(business.contactName);
  const done = job.status === "done";
  const stages = ["Requested", "Booked", "Done"];
  const current = done ? 3 : 2;
  return (
    <View style={{ gap: 16 }} testID="job-booked">
      <View style={{ gap: 8, borderRadius: radii["3xl"], backgroundColor: colors.emerald600, padding: 24 }}>
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255, 255, 255, 0.2)", alignItems: "center", justifyContent: "center" }}>
          <Check size={24} color={colors.white} />
        </View>
        <Text size="2xl" weight="semibold" style={{ color: colors.white, marginTop: 8 }} accessibilityRole="header">
          {done ? `${business.name} marked this job as done` : `You're booked with ${business.name}`}
        </Text>
        <Text style={{ color: "rgba(255, 255, 255, 0.85)" }}>
          {done
            ? `Something not right? Call ${first} on the number below.`
            : `${first} has your number and address, and will call you on ${job.phone} to confirm the time.`}
        </Text>
      </View>

      <View style={[card({ flexDirection: "row", padding: 16 })]}>
        {stages.map((s, i) => (
          <View key={s} style={{ flex: 1, alignItems: "center", gap: 6 }}>
            <View
              style={{
                width: 32,
                height: 32,
                borderRadius: 16,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: i < current ? colors.emerald600 : i === current ? colors.brand500 : colors.canvas,
              }}
            >
              {i < current ? (
                <Check size={16} color={colors.white} />
              ) : (
                <Text size="sm" weight="semibold" style={{ color: i === current ? colors.white : colors.inkSoft }}>
                  {i + 1}
                </Text>
              )}
            </View>
            <Text size="xs" weight={i === current ? "semibold" : "normal"} color={i === current ? "ink" : "inkSoft"}>
              {s}
            </Text>
          </View>
        ))}
      </View>

      <View style={card()}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Avatar name={business.name} color={business.color} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text weight="semibold">{business.name}</Text>
            <Text size="sm" color="inkSoft">
              {business.contactName} · {service?.pro ?? "Pro"}
            </Text>
          </View>
        </View>
        {quote.phone ? (
          <View style={{ gap: 8 }}>
            <Button icon={Phone} fullWidth onPress={() => open(`tel:${dialable(quote.phone!)}`, quote.phone!)} accessibilityLabel={`Call ${first} on ${quote.phone}`} testID="job-call">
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
      </View>

      <View style={card()}>
        <Text weight="semibold">What you agreed</Text>
        <View style={{ gap: 4 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 16 }}>
            <Text size="sm" color="inkSoft">
              {quoteTypeLabels[quote.priceType]}
            </Text>
            <Text size="sm" weight="medium" align="right">
              {quotePrice(quote)}
            </Text>
          </View>
          {quote.available ? (
            <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 16 }}>
              <Text size="sm" color="inkSoft">
                When
              </Text>
              <Text size="sm" weight="medium" align="right" style={{ flex: 1 }}>
                {quote.available}
              </Text>
            </View>
          ) : null}
        </View>
        {quote.message ? (
          <Text size="sm" color="inkSoft">
            “{quote.message}”
          </Text>
        ) : null}
        <Text size="sm" color="inkSoft">
          You pay {first} directly. LekkerFix doesn&apos;t take payments yet.
        </Text>
      </View>
    </View>
  );
}

export function Cancelled() {
  return (
    <View style={card({ alignItems: "center", padding: 24 })} testID="job-cancelled">
      <Text size="xl" weight="semibold" align="center" accessibilityRole="header">
        You cancelled this request
      </Text>
      <Text size="sm" color="inkSoft" align="center">
        Pros can no longer see it or send quotes.
      </Text>
      <Button onPress={() => router.push(requestHref())} style={{ alignSelf: "center", marginTop: 8 }}>
        Start a new request
      </Button>
    </View>
  );
}
