"use client";

import { useEffect, useRef, useState, useSyncExternalStore, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarCheck,
  CalendarClock,
  CalendarPlus,
  Check,
  CircleCheck,
  CircleX,
  Clock,
  Copy,
  Link2,
  LoaderCircle,
  MapPin,
  Phone,
  Siren,
  Users,
} from "lucide-react";
import { getService, proNoun, type Service } from "@/lib/data";
import { formatDateTime, frequencyLabel, urgencyLabel, whenText } from "@/lib/jobs";
import { distanceKm } from "@/lib/places";
import { listingPrice, quotePrice, quoteTypeLabels } from "@/lib/prices";
import { appointmentText, dayOptions, googleCalendarUrl, timeOptions } from "@/lib/appointments";
import type { Appointment, CustomerJob, RequestSaveState } from "@/lib/types";
import { useCatalog } from "@/components/catalog-provider";
import { Avatar } from "@/components/avatar";
import { formatKm } from "@/components/pro-card";
import { VerifiedBadges } from "@/components/verified-badges";
import { Badge, Button, ButtonLink, JobStatusBadge, Notice, cardClass } from "@/components/ui";
import {
  acceptQuoteAction,
  answerNewTimeAction,
  askEveryoneAction,
  askNewTimeAction,
  cancelBookingAction,
  cancelRequestAction,
  saveToMyAccountAction,
} from "./actions";

type JobQuote = CustomerJob["quotes"][number];

// How often an open request checks for new quotes.
const REFRESH_MS = 20_000;

function firstName(name: string) {
  return name.trim().split(/\s+/)[0] ?? name;
}

// A customer's request: where it stands, what happens next, the quotes to
// compare, and how to get back here. `saved` says how the link box offers
// to keep it (see RequestSaveState).
export function JobView({ job, fresh, saved }: { job: CustomerJob; fresh: boolean; saved: RequestSaveState }) {
  const catalog = useCatalog();
  const router = useRouter();
  const service = getService(catalog, job.service);
  const accepted = job.quotes.find((q) => q.status === "accepted");

  // New quotes, and answers about the appointment, show up without reloading.
  useEffect(() => {
    if (job.status !== "open" && job.status !== "booked") return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [job.status, router]);

  const saveBox = <SaveLink jobId={job.id} number={job.number} fresh={fresh} saved={saved} />;
  return (
    <div className="space-y-8">
      {/* Just sent: say so first, with the way back. Later visits put the
          request's status first. */}
      {fresh && saveBox}
      <Header job={job} service={service} />
      {job.status === "open" && <Offers job={job} service={service} />}
      {(job.status === "booked" || job.status === "done") && accepted && (
        <Booked job={job} service={service} quote={accepted} />
      )}
      {job.status === "cancelled" && (
        <section className={cardClass({ padding: "lg", className: "flex flex-col items-center text-center" })}>
          <span className="grid size-14 place-items-center rounded-full bg-oat text-ink-soft [&_svg]:size-7" aria-hidden>
            <CircleX />
          </span>
          <h2 className="heading-3 mt-4">
            {job.cancelledBy === "business"
              ? `${accepted?.business.name ?? "The business"} cancelled the appointment`
              : !accepted
                ? "You cancelled this request"
                : job.cancelledBy === "customer"
                  ? "You cancelled the appointment"
                  : "This appointment was cancelled"}
          </h2>
          {job.cancelReason && <p className="mt-1 break-words">Reason: &ldquo;{job.cancelReason}&rdquo;</p>}
          <p className="mt-1 text-ink-soft">
            {job.cancelledBy === "business"
              ? "Sorry about that. Send a new request and other businesses can quote."
              : "Businesses can no longer see it or send quotes."}
          </p>
          <ButtonLink href="/request" className="mt-6">
            Ask for help
          </ButtonLink>
        </section>
      )}
      {!fresh && saveBox}
      <Details job={job} service={service} />
    </div>
  );
}

// "Request #1042 · Plumbing · Today", the title, the status in words and
// the steps a request goes through.
function Header({ job, service }: { job: CustomerJob; service?: Service }) {
  const when = job.visit ? frequencyLabel(job.visit.frequency) : job.urgency === "emergency" ? null : urgencyLabel(job.urgency);
  const quotes = job.quotes.filter((q) => q.status === "sent").length;
  return (
    <header className="space-y-4">
      <div className="space-y-2">
        <p className="text-body-sm font-semibold text-ink-soft">
          Request #{job.number} · {service?.name ?? "Home service"}
          {when && ` · ${when}`}
        </p>
        <h1 className="heading-1 break-words">{job.title}</h1>
      </div>
      <div className="flex flex-wrap gap-2">
        <JobStatusBadge status={job.status} quotes={quotes} />
        {job.urgency === "emergency" && (
          <Badge tone="alarm" icon={<Siren aria-hidden />}>
            Emergency
          </Badge>
        )}
      </div>
      {job.status !== "cancelled" && <Tracker job={job} quotes={quotes} />}
    </header>
  );
}

// Sent, Quotes in, Booked, Done. Steps behind are ticked; the next one has
// an outline, so a booked request doesn't look finished.
function Tracker({ job, quotes }: { job: CustomerJob; quotes: number }) {
  const stages = ["Sent", "Quotes in", "Confirmed", "Done"];
  const reached = { open: quotes > 0 ? 2 : 1, booked: 3, done: 4, cancelled: 0 }[job.status];
  return (
    <ol aria-label="Progress" className="grid grid-cols-4 gap-1 pt-1">
      {stages.map((s, i) => {
        const done = i < reached;
        const next = i === reached;
        return (
          <li key={s} aria-current={next ? "step" : undefined} className="relative flex flex-col items-center text-center">
            {i > 0 && (
              <span
                className={`absolute right-1/2 top-4 h-0.5 w-full -translate-y-1/2 ${done ? "bg-leaf" : "bg-line"}`}
                aria-hidden
              />
            )}
            <span
              className={`relative z-[1] grid size-8 place-items-center rounded-full text-badge font-bold ${
                done
                  ? "bg-leaf text-white"
                  : next
                    ? "border-2 border-brand-600 bg-white text-brand-700"
                    : "border-2 border-line bg-white text-ink-soft"
              }`}
              aria-hidden
            >
              {done ? <Check className="size-4" strokeWidth={3} /> : i + 1}
            </span>
            <span className={`mt-1.5 text-badge leading-tight ${next ? "font-bold text-ink" : done ? "text-ink" : "text-ink-soft"}`}>
              {s}
              <span className="sr-only">{done ? " (done)" : next ? " (next)" : ""}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

const noSubscribe = () => () => {};

// The way back to this request. The id in the link is private, so having
// the link is what opens it, with or without an account. A signed-in
// customer has it saved in their account; anyone else is offered one.
function SaveLink({ jobId, number, fresh, saved }: { jobId: string; number: number; fresh: boolean; saved: RequestSaveState }) {
  const [copied, setCopied] = useState(false);
  const [showUrl, setShowUrl] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const url = useSyncExternalStore(
    noSubscribe,
    () => window.location.href.split("?")[0],
    () => "",
  );

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      // No clipboard (an old browser, or not https): show the link to copy by hand.
      setShowUrl(true);
    }
  }

  function save() {
    setError(null);
    start(async () => {
      const result = await saveToMyAccountAction(jobId);
      if (result.error) setError(result.error);
    });
  }

  const copyButton = (variant: "secondary" | "tertiary") =>
    url && (
      <Button variant={variant} onClick={copy} iconStart={copied ? <Check /> : <Copy />} data-testid="copy-link" className={variant === "tertiary" ? "-ml-3" : ""}>
        {copied ? "Copied" : "Copy link"}
      </Button>
    );
  const urlBox = showUrl && (
    <input
      readOnly
      value={url}
      aria-label="Your private link"
      onFocus={(e) => e.target.select()}
      className="input text-body-sm"
    />
  );
  const linkNote = (
    <p className="flex items-start gap-2.5">
      <Link2 className="mt-1 size-5 shrink-0 text-ink-soft" aria-hidden />
      <span>
        Save this page&apos;s link. It&apos;s your private way back to see quotes and book, and anyone with it can see this
        request.
      </span>
    </p>
  );

  let body: ReactNode;
  if (saved === "yours") {
    body = (
      <>
        <p className="flex items-start gap-2.5 font-semibold">
          {!fresh && <CircleCheck className="mt-0.5 size-6 shrink-0 text-leaf" aria-hidden />}
          <span>
            Saved in your account. Find it any time under{" "}
            <Link href="/my-requests" className="link">
              My requests
            </Link>
            .
          </span>
        </p>
        <div className="flex flex-wrap items-center gap-x-2">{copyButton("tertiary")}</div>
        {urlBox}
      </>
    );
  } else if (saved === "can-save") {
    body = (
      <>
        <p>Save this request to your account, so it shows under My requests on any device.</p>
        <div>
          <Button variant={fresh ? "primary" : "secondary"} onClick={save} loading={pending} loadingText="Saving..." data-testid="save-to-account">
            Save to my account
          </Button>
        </div>
        {error && (
          <Notice tone="alarm" role="alert">
            {error}
          </Notice>
        )}
        <div className="space-y-1 text-body-sm text-ink-soft">
          {linkNote}
          {copyButton("tertiary")}
        </div>
        {urlBox}
      </>
    );
  } else {
    body = (
      <>
        {linkNote}
        <div>{copyButton("secondary")}</div>
        {urlBox}
        {saved === "guest" &&
          (fresh ? (
            <div className="mt-2 space-y-3 border-t border-leaf/25 pt-5">
              <p>
                <span className="font-bold">Want all your requests in one place?</span> Create a free account and this request
                is saved to it. You can still use this link.
              </p>
              <ButtonLink href={`/signup/customer?job=${jobId}`} data-testid="create-account-link">
                Create a free account
              </ButtonLink>
            </div>
          ) : (
            <p className="text-body-sm text-ink-soft">
              Want all your requests in one place?{" "}
              <Link href={`/signup/customer?job=${jobId}`} className="link inline-flex min-h-11 items-center" data-testid="create-account-link">
                Create a free account
              </Link>
            </p>
          ))}
      </>
    );
  }

  return (
    <section
      aria-label={fresh ? undefined : "Your link to this request"}
      aria-labelledby={fresh ? "request-sent" : undefined}
      data-testid="save-box"
      data-state={saved ?? "none"}
      className={
        fresh
          ? "space-y-4 rounded-card bg-leaf-tint p-5 sm:p-7"
          : cardClass({ padding: saved === "yours" ? "sm" : "md", className: "space-y-3" })
      }
    >
      {fresh && (
        <h2 id="request-sent" className="heading-panel flex items-center gap-3 text-leaf-ink">
          <CircleCheck className="size-8 shrink-0 text-leaf" aria-hidden />
          Request #{number} sent
        </h2>
      )}
      {body}
    </section>
  );
}

function Offers({ job, service }: { job: CustomerJob; service?: Service }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const keepRef = useRef<HTMLButtonElement>(null);
  const plural = proNoun(service, true);
  const quotes = job.quotes.filter((q) => q.status === "sent");
  const requested = job.requested;

  useEffect(() => {
    if (confirmCancel) keepRef.current?.focus();
  }, [confirmCancel]);

  function act(action: () => Promise<{ error?: string }>) {
    setError(null);
    start(async () => {
      const result = await action();
      if (result.error) setError(result.error);
    });
  }

  const waiting = requested
    ? job.listing
      ? `Waiting for ${requested.name} to confirm a day and time. You'll see it here, and then you confirm.`
      : `Sent to ${requested.name} only. You'll see their reply here.`
    : job.requestedGone
      ? `The pro you asked is no longer on LekkerFix. Ask other ${plural} instead.`
      : job.matching > 0
        ? `Sent to ${job.matching} ${job.matching === 1 ? proNoun(service) : plural} near you. Quotes appear here as they come in.`
        : `No ${plural} cover your area for this yet. Your request stays open, and new ${plural} who join will see it.`;

  return (
    <section aria-labelledby="quotes-title" className="space-y-4">
      {quotes.length > 0 ? (
        <div>
          <h2 id="quotes-title" className="heading-panel">
            {requested && job.listing ? `Reply from ${requested.name}` : "Quotes to compare"}
          </h2>
          <p className="mt-1 text-ink-soft">
            Each one says when they can come. Press Accept on the one you want: that time is then confirmed. Nothing is booked
            until you do, and you pay the business directly.
          </p>
        </div>
      ) : (
        <h2 id="quotes-title" className="sr-only">
          Quotes
        </h2>
      )}

      {job.declinedBy.length > 0 && (
        <Notice tone="sand" title={`${job.declinedBy.join(" and ")} can't take this job`}>
          <p>We&apos;ve sent your request to other {plural} near you instead.</p>
        </Notice>
      )}

      {error && (
        <Notice tone="alarm" role="alert">
          {error}
        </Notice>
      )}

      {quotes.map((q) => (
        <QuoteCard
          key={q.id}
          job={job}
          quote={q}
          pending={pending}
          onAccept={() => act(() => acceptQuoteAction(job.id, q.id))}
        />
      ))}

      <Notice
        tone="sand"
        icon={<LoaderCircle className="animate-spin [animation-duration:2s]" />}
        title={quotes.length ? "More quotes may come in" : "What happens next"}
      >
        <p>{waiting} This page updates by itself.</p>
        {!quotes.length && <p className="mt-1">You choose the quote you like. Nothing is booked until you accept one.</p>}
      </Notice>

      {confirmCancel ? (
        <div className="space-y-3 rounded-card border border-line bg-white p-5" role="group" aria-labelledby="cancel-question">
          <p id="cancel-question" className="font-semibold">
            Cancel this request? Businesses won&apos;t see it or be able to send quotes any more.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button variant="danger" loading={pending} onClick={() => act(() => cancelRequestAction(job.id))} data-testid="confirm-cancel">
              Yes, cancel it
            </Button>
            <Button ref={keepRef} variant="secondary" onClick={() => setConfirmCancel(false)}>
              Keep it
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3 sm:flex-row sm:justify-between">
          {(requested || job.requestedGone) && (
            <Button variant="secondary" loading={pending} iconStart={<Users />} onClick={() => act(() => askEveryoneAction(job.id))}>
              Ask other {plural} too
            </Button>
          )}
          <Button variant="tertiary" onClick={() => setConfirmCancel(true)} className="self-start sm:ml-auto" data-testid="cancel-request">
            Cancel request
          </Button>
        </div>
      )}
    </section>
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
  onAccept,
}: {
  job: CustomerJob;
  quote: JobQuote;
  pending: boolean;
  onAccept: () => void;
}) {
  const { business } = quote;
  const [confirming, setConfirming] = useState(false);
  const notYetRef = useRef<HTMLButtonElement>(null);
  const km = kmFrom(job, quote);

  useEffect(() => {
    if (confirming) notYetRef.current?.focus();
  }, [confirming]);

  return (
    <article className={cardClass({ padding: "md" })}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div className="flex min-w-0 flex-1 gap-4">
          <Avatar name={business.name} color={business.color} size="size-12 text-base" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <h3 className="heading-3">
              {business.listed ? (
                <Link href={`/pros/${business.slug}`} className="underline decoration-control decoration-2 underline-offset-4 hover:decoration-ink">
                  {business.name}
                </Link>
              ) : (
                business.name
              )}
            </h3>
            <p className="text-body-sm text-ink-soft">
              {business.contactName}
              {business.yearsExperience ? ` · ${business.yearsExperience} years experience` : ""}
            </p>
            <p className="flex items-start gap-1.5 text-body-sm text-ink-soft">
              <MapPin className="mt-0.5 size-5 shrink-0" aria-hidden />
              {km !== undefined ? `${business.base}, ${formatKm(km)} away` : `Based in ${business.base}`}
            </p>
            <VerifiedBadges business={business} compact />
          </div>
        </div>
        <div className="border-t border-line pt-3 sm:border-0 sm:pt-0 sm:text-right">
          <p className="text-badge font-semibold text-ink-soft">{quoteTypeLabels[quote.priceType]}</p>
          <p className="price text-[1.75rem] font-extrabold leading-tight">{quotePrice(quote)}</p>
          {!quote.startsAt && quote.available && (
            <p className="mt-1 inline-flex items-center gap-1.5 text-body-sm text-ink-soft">
              <Clock className="size-5 shrink-0" aria-hidden /> {quote.available}
            </p>
          )}
        </div>
      </div>

      {quote.startsAt && (
        <p className="mt-4 flex items-start gap-2.5 rounded-input bg-leaf-tint p-4 font-bold text-leaf-ink">
          <CalendarClock className="mt-0.5 size-6 shrink-0" aria-hidden />
          <span>
            Can come {comeText(quote.startsAt, quote.hours)}
          </span>
        </p>
      )}

      {quote.message && (
        <blockquote className="mt-4 whitespace-pre-line break-words rounded-input bg-sand p-4">&ldquo;{quote.message}&rdquo;</blockquote>
      )}
      {quote.priceType === "callout" && (
        <p className="mt-3 text-body-sm text-ink-soft">This is the call-out fee. Labour and parts are quoted on site.</p>
      )}
      {quote.priceType === "estimate" && (
        <p className="mt-3 text-body-sm text-ink-soft">An estimate. The final price is agreed with you before work starts.</p>
      )}

      {confirming ? (
        <div className="mt-5 space-y-3 rounded-input bg-brand-100 p-4" role="group" aria-label={`Book ${business.name}`}>
          <p>
            Book <span className="font-bold">{business.name}</span> for <span className="price font-bold">{quotePrice(quote)}</span>
            {quote.startsAt && <>, {comeText(quote.startsAt, quote.hours)}</>}? We&apos;ll share your name, number and address
            with them, and close the other quotes.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button size="lg" loading={pending} onClick={onAccept} iconStart={<Check />} className="sm:flex-1">
              Yes, book {firstName(business.contactName)}
            </Button>
            <Button ref={notYetRef} size="lg" variant="secondary" onClick={() => setConfirming(false)}>
              Not yet
            </Button>
          </div>
        </div>
      ) : (
        <Button size="lg" block onClick={() => setConfirming(true)} className="mt-5">
          {quote.startsAt ? "Accept this time and book" : "Accept and book"}
        </Button>
      )}
    </article>
  );
}

// "tomorrow at 09:00 to 11:00", or "on Thu 6 Nov at 09:00".
function comeText(iso: string, hours: number | null) {
  const text = appointmentText(iso, hours);
  return /^(Today|Tomorrow)/.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : `on ${text}`;
}

function Booked({ job, service, quote }: { job: CustomerJob; service?: Service; quote: JobQuote }) {
  const { business } = quote;
  const first = firstName(business.contactName);
  const done = job.status === "done";
  const appointment = job.appointment;
  const startsAt = appointment?.startsAt ?? null;
  const when = startsAt ? appointmentText(startsAt, appointment?.hours) : null;
  return (
    <section className="space-y-4">
      <div className="rounded-card bg-leaf-tint p-5 text-leaf-ink sm:p-7">
        <span className="grid size-12 place-items-center rounded-full bg-white text-leaf [&_svg]:size-7" aria-hidden>
          {done ? <CircleCheck /> : <CalendarCheck />}
        </span>
        <h2 className="heading-panel mt-4">
          {done ? `${business.name} marked this job as done` : when ? `Confirmed: ${when}` : `You're booked with ${business.name}`}
        </h2>
        <p className="mt-2">
          {done ? (
            `Something not right? Call ${first} on the number below.`
          ) : when ? (
            <>
              {business.name} is coming then. {first} has your number (
              <span className="whitespace-nowrap">{job.phone}</span>) and address.
            </>
          ) : (
            <>
              {first} has your number and address, and will call you on{" "}
              <span className="whitespace-nowrap">{job.phone}</span> to confirm the time.
            </>
          )}
        </p>
        {!done && startsAt && (
          <div className="mt-4 flex flex-wrap gap-3">
            <ButtonLink href={`/jobs/${job.id}/calendar`} variant="secondary" iconStart={<CalendarPlus />}>
              Add to calendar
            </ButtonLink>
            <ButtonLink
              href={googleCalendarUrl({
                uid: job.id,
                title: `${business.name}: ${job.title}`,
                startsAt,
                hours: appointment?.hours ?? null,
                details: `${business.contactName}${quote.phone ? `, ${quote.phone}` : ""}. LekkerFix request #${job.number}.`,
                location: [job.address, job.location.label].filter(Boolean).join(", "),
              })}
              target="_blank"
              rel="noreferrer"
              variant="tertiary"
            >
              Google Calendar
            </ButtonLink>
          </div>
        )}
      </div>

      {!done && appointment?.move && <MoveNotice job={job} move={appointment.move} business={business.name} />}

      <div className={cardClass({ padding: "md", className: "flex flex-col gap-4 sm:flex-row sm:items-center" })}>
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <Avatar name={business.name} color={business.color} />
          <div className="min-w-0">
            <p className="heading-3">{business.name}</p>
            <p className="text-body-sm text-ink-soft">
              {business.contactName} · {service?.pro ?? "Pro"}
            </p>
          </div>
        </div>
        {quote.phone && (
          <ButtonLink href={`tel:${quote.phone.replace(/[^\d+]/g, "")}`} size="lg" iconStart={<Phone />} className="price">
            Call {quote.phone}
          </ButtonLink>
        )}
      </div>

      <div className={cardClass({ padding: "md" })}>
        <h3 className="heading-3">What you agreed</h3>
        <dl className="mt-3 space-y-2">
          <div className="flex justify-between gap-4">
            <dt className="text-ink-soft">{quoteTypeLabels[quote.priceType]}</dt>
            <dd className="price shrink-0 text-right font-bold">{quotePrice(quote)}</dd>
          </div>
          {(when || quote.available) && (
            <div className="flex justify-between gap-4">
              <dt className="text-ink-soft">When</dt>
              <dd className="min-w-0 text-right font-bold">{when ?? quote.available}</dd>
            </div>
          )}
        </dl>
        {quote.message && <p className="mt-3 whitespace-pre-line break-words text-ink-soft">&ldquo;{quote.message}&rdquo;</p>}
        <p className="mt-4 text-body-sm text-ink-soft">You pay {first} directly. LekkerFix doesn&apos;t take payments yet.</p>
      </div>

      {!done && <BookingControls job={job} business={business.name} moving={appointment?.move?.by === "customer"} />}
    </section>
  );
}

// A new time one side asked for: the business's to accept or turn down, or
// the customer's own, waiting, with a way to take it back.
function MoveNotice({ job, move, business }: { job: CustomerJob; move: NonNullable<Appointment["move"]>; business: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const newTime = appointmentText(move.startsAt, job.appointment?.hours);
  function answer(accept: boolean) {
    setError(null);
    start(async () => {
      const result = await answerNewTimeAction(job.id, accept, move.startsAt);
      if (result.error) setError(result.error);
    });
  }
  const problem = error && (
    <Notice tone="alarm" role="alert" className="mt-3">
      {error}
    </Notice>
  );
  if (move.by === "customer") {
    return (
      <Notice tone="sand" title={`You asked to move it to ${newTime}`}>
        <p>Waiting for {business} to accept. Until then, the time above stays.</p>
        {problem}
        <Button variant="secondary" loading={pending} onClick={() => answer(false)} className="mt-3">
          Take back my request
        </Button>
      </Notice>
    );
  }
  return (
    <Notice tone="peach" title={`${business} asked to move it to ${newTime}`}>
      {move.note && <p className="break-words">&ldquo;{move.note}&rdquo;</p>}
      {problem}
      <div className="mt-3 flex flex-col gap-3 sm:flex-row">
        <Button loading={pending} onClick={() => answer(true)}>
          Accept the new time
        </Button>
        <Button variant="secondary" loading={pending} onClick={() => answer(false)}>
          Keep the time we agreed
        </Button>
      </div>
    </Notice>
  );
}

// Ask for a new time, or cancel the appointment with a reason.
function BookingControls({ job, business, moving }: { job: CustomerJob; business: string; moving: boolean }) {
  const [open, setOpen] = useState<"move" | "cancel" | null>(null);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [sent, setSent] = useState(false);
  const [days] = useState(() => dayOptions());

  function close() {
    setOpen(null);
    setError(null);
    setFields({});
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (name: string) => String(form.get(name) ?? "");
    setError(null);
    start(async () => {
      const result =
        open === "move"
          ? await askNewTimeAction(job.id, value("date"), value("time"), value("note"))
          : await cancelBookingAction(job.id, value("reason"));
      setFields(result.fields ?? {});
      if (result.error) setError(result.error);
      else {
        setSent(open === "move");
        setOpen(null);
      }
    });
  }

  if (open === "move") {
    return (
      <form onSubmit={submit} noValidate className={cardClass({ padding: "md", className: "space-y-5" })}>
        <div>
          <h3 className="heading-3">Ask for a new time</h3>
          <p className="mt-1 text-ink-soft">{business} is asked to accept it. Until they do, the time you agreed stays.</p>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="label">New day</span>
            <select name="date" defaultValue="" className="input" aria-invalid={fields.date ? true : undefined}>
              <option value="" disabled>
                Choose a day
              </option>
              {days.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </select>
            {fields.date && <span className="mt-1 block font-semibold text-alarm-ink">{fields.date}</span>}
          </label>
          <label className="block">
            <span className="label">New start time</span>
            <select name="time" defaultValue="" className="input" aria-invalid={fields.time ? true : undefined}>
              <option value="" disabled>
                Choose a time
              </option>
              {timeOptions.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            {fields.time && <span className="mt-1 block font-semibold text-alarm-ink">{fields.time}</span>}
          </label>
        </div>
        <label className="block">
          <span className="label">
            Message to {business} <span className="font-normal text-ink-soft">(optional)</span>
          </span>
          <input name="note" maxLength={300} className="input" placeholder="For example: I have to work late that day." />
        </label>
        {error && (
          <Notice tone="alarm" role="alert">
            {error}
          </Notice>
        )}
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button type="submit" loading={pending} loadingText="Sending…">
            Send the new time
          </Button>
          <Button variant="secondary" onClick={close}>
            Never mind
          </Button>
        </div>
      </form>
    );
  }

  if (open === "cancel") {
    return (
      <form onSubmit={submit} noValidate className="space-y-4 rounded-card bg-alarm-tint p-5 text-alarm-ink">
        <h3 className="heading-3">Cancel this appointment?</h3>
        <p>{business} is told straight away. Asking for a new time is often easier for both of you.</p>
        <label className="block">
          <span className="label">Why? {business} sees this</span>
          <textarea name="reason" rows={2} maxLength={300} className="input" aria-invalid={fields.reason ? true : undefined} />
          {fields.reason && <span className="mt-1 block font-semibold">{fields.reason}</span>}
        </label>
        {error && !fields.reason && (
          <Notice tone="alarm" role="alert">
            {error}
          </Notice>
        )}
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button type="submit" variant="danger" loading={pending} loadingText="Cancelling…">
            Yes, cancel it
          </Button>
          <Button variant="secondary" onClick={close}>
            Keep the appointment
          </Button>
        </div>
      </form>
    );
  }

  return (
    <div className="space-y-3">
      {sent && (
        <Notice tone="leaf" role="status">
          We&apos;ve asked {business}. The time changes once they accept it.
        </Notice>
      )}
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button variant="secondary" iconStart={<CalendarClock />} onClick={() => setOpen("move")}>
          {moving ? "Ask for a different time" : "Need a different time?"}
        </Button>
        <Button variant="tertiary" iconStart={<CircleX />} onClick={() => setOpen("cancel")} className="self-start">
          Cancel appointment
        </Button>
      </div>
    </div>
  );
}

// What was asked for, for reference, under the status and quotes.
function Details({ job, service }: { job: CustomerJob; service?: Service }) {
  const booking = service?.booking ?? "callout";
  return (
    <section aria-labelledby="details-title" className={cardClass({ padding: "md" })}>
      <h2 id="details-title" className="heading-3">
        What you asked for
      </h2>
      {job.listing && (
        <p className="mt-2">
          Booking <span className="font-bold">{job.listing.name}</span> at{" "}
          <span className="price font-bold">{listingPrice(job.listing)}</span>
          {job.requested && <> with {job.requested.name}</>}
        </p>
      )}
      {job.description && <p className="mt-2 whitespace-pre-line break-words">{job.description}</p>}
      <ul className="mt-4 space-y-2 text-body-sm text-ink-soft">
        <li className="flex items-start gap-2">
          <MapPin className="mt-0.5 size-5 shrink-0" aria-hidden />
          <span className="min-w-0 break-words">{[job.address, job.location.label].filter(Boolean).join(", ")}</span>
        </li>
        {job.urgency !== "emergency" && (
          <li className="flex items-start gap-2">
            <CalendarClock className="mt-0.5 size-5 shrink-0" aria-hidden />
            <span>
              {whenText(job, booking)}
              {booking === "quote" && !job.listing && ". Final price confirmed on site"}
            </span>
          </li>
        )}
        <li className="flex items-start gap-2">
          <Clock className="mt-0.5 size-5 shrink-0" aria-hidden />
          <span>Sent {formatDateTime(job.createdAt)}</span>
        </li>
      </ul>
      {job.photos.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-2">
          {job.photos.map((src, i) => (
            <li key={i}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt={`Photo ${i + 1}`} className="size-24 rounded-input border border-line object-cover" />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
