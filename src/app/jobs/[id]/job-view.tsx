"use client";

import { useEffect, useRef, useState, useSyncExternalStore, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarCheck,
  CalendarClock,
  CalendarPlus,
  CalendarRange,
  Camera,
  Check,
  CircleCheck,
  CircleX,
  Clock,
  Copy,
  Flag,
  Link2,
  LoaderCircle,
  MapPin,
  Siren,
  Star,
  X,
} from "lucide-react";
import { getService, proNoun, type Service } from "@/lib/data";
import { MAX_COMPLAINT_PHOTOS, complaintReasonLabel, complaintReasons } from "@/lib/complaints";
import {
  estimateText,
  formatDate,
  formatDateTime,
  frequencyLabel,
  jobStage,
  preferredText,
  urgencyLabel,
  whenText,
} from "@/lib/jobs";
import { distanceKm } from "@/lib/places";
import { listingPrice } from "@/lib/prices";
import { shrinkPhoto } from "@/lib/shrink-photo";
import { appointmentText, dayOptions, googleCalendarUrl, timeOptions } from "@/lib/appointments";
import type { Appointment, CustomerJob, JobBusiness, RequestSaveState } from "@/lib/types";
import { useCatalog } from "@/components/catalog-provider";
import { Avatar } from "@/components/avatar";
import { BusinessChoice } from "@/components/business-choice";
import { ContactButtons, Conversation } from "@/components/conversation";
import { formatKm } from "@/components/pro-card";
import { Stars } from "@/components/rating";
import { VerifiedBadges } from "@/components/verified-badges";
import { Badge, Button, ButtonLink, JobStatusBadge, Notice, cardClass } from "@/components/ui";
import {
  answerNewTimeAction,
  askNewTimeAction,
  cancelBookingAction,
  cancelRequestAction,
  chooseBusinessAction,
  complaintAction,
  confirmDoneAction,
  reviewAction,
  saveToMyAccountAction,
  sendMessageAction,
} from "./actions";
import { formatPhone } from "@/lib/phone";

// How often an open or booked request checks for news (a reply, a new time,
// a message).
const REFRESH_MS = 20_000;

function firstName(name: string) {
  return name.trim().split(/\s+/)[0] ?? name;
}

type Result = { error?: string; fields?: Record<string, string> };

// Runs a server action in a transition and keeps its error, for buttons.
function useAction() {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  function act(action: () => Promise<Result>, after?: (result: Result) => void) {
    setError(null);
    start(async () => {
      const result = await action();
      if (result.error) setError(result.error);
      after?.(result);
    });
  }
  return { pending, error, act };
}

const noSubscribe = () => () => {};

// A customer's request: where it stands, the business it is with, the
// messages between them, and afterwards a review or a complaint. `saved`
// says how the link box offers to keep it (see RequestSaveState).
export function JobView({ job, fresh, saved }: { job: CustomerJob; fresh: boolean; saved: RequestSaveState }) {
  const catalog = useCatalog();
  const router = useRouter();
  const service = getService(catalog, job.service);
  const business = job.business;

  // Replies, messages and answers about the appointment show up without
  // reloading.
  useEffect(() => {
    if (job.status !== "open" && job.status !== "booked") return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [job.status, router]);

  const stage = jobStage(job);
  // "Report a problem" on a completed job opens the complaint form below.
  const [reporting, setReporting] = useState(false);
  const saveBox = <SaveLink jobId={job.id} number={job.number} fresh={fresh} saved={saved} />;
  const talk = business && (
    <Conversation
      messages={job.messages}
      me="customer"
      otherName={business.name}
      closed={job.status === "cancelled"}
      intro={`Ask ${firstName(business.contactName)} anything, or agree the details. We email them when you write.`}
      onSend={(body) => sendMessageAction(job.id, body)}
    />
  );
  return (
    <div className="space-y-8">
      {/* Just sent: say so first, with the way back. Later visits put the
          request's status first. */}
      {fresh && saveBox}
      <Header job={job} service={service} />
      {job.status === "open" && business && <Waiting job={job} business={business} service={service} />}
      {job.status === "open" && !business && <ChooseAnother job={job} service={service} />}
      {stage === "accepted" && business && <Accepted job={job} service={service} business={business} />}
      {(stage === "appointment" || stage === "completed") && business && (
        <Booked job={job} service={service} business={business} onReport={() => setReporting(true)} />
      )}
      {job.status === "cancelled" && <Cancelled job={job} />}
      {talk}
      {job.status === "done" && job.completionConfirmedAt && business && <ReviewBox job={job} business={business} />}
      {/* A completed job waiting for the customer has "Report a problem" up
          top, which opens this form. */}
      {business &&
        job.status !== "open" &&
        (reporting || job.complaint || !(job.status === "done" && !job.completionConfirmedAt)) && (
          <ComplaintBox job={job} business={business} open={reporting} setOpen={setReporting} />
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
        <JobStatusBadge
          status={job.status}
          hasAppointment={job.appointment !== null}
          needsBusiness={job.status === "open" && !job.business}
        />
        {job.urgency === "emergency" && (
          <Badge tone="alarm" icon={<Siren aria-hidden />}>
            Emergency
          </Badge>
        )}
      </div>
      {job.status !== "cancelled" && <Tracker job={job} />}
    </header>
  );
}

// Sent, Accepted, Time agreed, Done. Steps behind are ticked; the next one
// has an outline, so an accepted job doesn't look finished.
function Tracker({ job }: { job: CustomerJob }) {
  const stages = ["Sent", "Accepted", "Time agreed", "Done"];
  const reached = { waiting: 1, accepted: 2, appointment: 3, completed: 4, cancelled: 0 }[jobStage(job)];
  // Blue while the job is under way, green once it's completed.
  const fill = reached === 4 ? "bg-leaf" : "bg-brand-600";
  return (
    <ol aria-label="Progress" className="grid grid-cols-4 gap-1 pt-1">
      {stages.map((s, i) => {
        const done = i < reached;
        const next = i === reached;
        return (
          <li key={s} aria-current={next ? "step" : undefined} className="relative flex flex-col items-center text-center">
            {i > 0 && (
              <span
                className={`absolute right-1/2 top-4 h-0.5 w-full -translate-y-1/2 ${done ? fill : "bg-line"}`}
                aria-hidden
              />
            )}
            <span
              className={`relative z-[1] grid size-8 place-items-center rounded-full text-badge font-bold ${
                done
                  ? `${fill} text-white`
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
        Save this page&apos;s link. It&apos;s your private way back to follow it and talk to the business, and anyone with it can see this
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

function kmFrom(job: CustomerJob, business: JobBusiness) {
  const { lat, lng } = job.location;
  if (lat === undefined || lng === undefined || business.lat === null || business.lng === null) return undefined;
  return distanceKm({ lat, lng }, { lat: business.lat, lng: business.lng });
}

// The business's name, checks and how to reach them.
function BusinessCard({ job, business, service }: { job: CustomerJob; business: JobBusiness; service?: Service }) {
  const km = kmFrom(job, business);
  return (
    <div className={cardClass({ padding: "md", className: "space-y-4" })} data-testid="job-business">
      <div className="flex min-w-0 gap-4">
        <Avatar name={business.name} color={business.color} logo={business.logo} />
        <div className="min-w-0 flex-1 space-y-1.5">
          <h3 className="heading-3 [overflow-wrap:anywhere]">
            {business.listed ? (
              <Link
                href={`/pros/${business.slug}`}
                className="underline decoration-control decoration-2 underline-offset-4 hover:decoration-ink"
              >
                {business.name}
              </Link>
            ) : (
              business.name
            )}
          </h3>
          <p className="text-body-sm text-ink-soft">
            {business.contactName} · {service?.pro ?? "Pro"}
            {business.yearsExperience ? ` · ${business.yearsExperience} years experience` : ""}
          </p>
          <p className="flex items-start gap-1.5 text-body-sm text-ink-soft">
            <MapPin className="mt-0.5 size-5 shrink-0" aria-hidden />
            {km !== undefined ? `${business.base}, ${formatKm(km)} away` : `Based in ${business.base}`}
          </p>
          <VerifiedBadges business={business} compact />
        </div>
      </div>
      <ContactButtons
        phone={business.phone}
        name={firstName(business.contactName)}
        whatsappText={`Hi ${firstName(business.contactName)}, it's about my LekkerFix request #${job.number}: ${job.title}`}
      />
    </div>
  );
}

// Sent to one business, waiting for it to accept.
function Waiting({ job, business, service }: { job: CustomerJob; business: JobBusiness; service?: Service }) {
  const { pending, error, act } = useAction();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [switching, setSwitching] = useState(false);
  const keepRef = useRef<HTMLButtonElement>(null);
  const first = firstName(business.contactName);
  const wish = job.urgency === "emergency" ? null : preferredText(job);

  useEffect(() => {
    if (confirmCancel) keepRef.current?.focus();
  }, [confirmCancel]);

  return (
    <section aria-labelledby="waiting-title" className="space-y-4">
      <Notice tone="sand" icon={<LoaderCircle className="animate-spin [animation-duration:2s]" />} title={`Sent to ${business.name}`}>
        <p id="waiting-title">
          Waiting for {first} to accept it. When they do, they give an estimated day, and then agree the exact time
          with you. You&apos;ll see it here{job.email ? " and by email" : ""}. You can call, WhatsApp or message them
          in the meantime.
        </p>
        {wish && (
          <p className="mt-1">
            You asked for: <span className="font-semibold">{wish}</span>. This is your preference, not an appointment.
          </p>
        )}
        <p className="mt-1">This page updates by itself.</p>
      </Notice>

      <BusinessCard job={job} business={business} service={service} />

      <div className={cardClass({ padding: "md" })}>
        <h3 className="heading-3">The price</h3>
        <p className="mt-1">
          {job.listing ? (
            <>
              {job.listing.name}: <span className="price font-bold">{listingPrice(job.listing)}</span>
            </>
          ) : (
            `${first} agrees the price with you before any work starts.`
          )}
        </p>
        <p className="mt-2 text-body-sm text-ink-soft">You pay {first} directly. LekkerFix doesn&apos;t take payments.</p>
      </div>

      {error && (
        <Notice tone="alarm" role="alert">
          {error}
        </Notice>
      )}

      {switching && service && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="heading-panel">Choose a different {proNoun(service)}</h2>
            <Button variant="tertiary" iconStart={<X />} onClick={() => setSwitching(false)}>
              Close
            </Button>
          </div>
          <p className="text-ink-soft">Your request moves to the one you choose, and {business.name} won&apos;t see it any more.</p>
          <BusinessChoice
            service={service}
            point={pointOf(job)}
            exclude={[business.slug, ...job.declined.map((d) => d.slug)]}
            chooseLabel="Send to"
            onChoose={(c) => act(() => chooseBusinessAction(job.id, c.slug, c.listingId), (r) => !r.error && setSwitching(false))}
          />
        </div>
      )}

      {confirmCancel ? (
        <div className="space-y-3 rounded-card border border-line bg-white p-5" role="group" aria-labelledby="cancel-question">
          <p id="cancel-question" className="font-semibold">
            Cancel this request? {business.name} won&apos;t see it any more.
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
          {!switching && service && (
            <Button variant="secondary" loading={pending} onClick={() => setSwitching(true)} data-testid="choose-different">
              Choose a different business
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

function pointOf(job: CustomerJob) {
  const { lat, lng } = job.location;
  return lat !== undefined && lng !== undefined ? { lat, lng } : undefined;
}

// The business turned it down (or left): the customer chooses another.
function ChooseAnother({ job, service }: { job: CustomerJob; service?: Service }) {
  const { pending, error, act } = useAction();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const latest = job.declined[0];
  return (
    <section aria-labelledby="choose-title" className="space-y-4">
      <div className="rounded-card bg-brand-100 p-5 sm:p-6">
        <h2 id="choose-title" className="heading-panel">
          {latest ? `${latest.name} can't take this job` : "Choose a business for your request"}
        </h2>
        {latest?.reason && <p className="mt-2 break-words">They said: &ldquo;{latest.reason}&rdquo;</p>}
        <p className="mt-2">
          Choose another {proNoun(service)} below and we&apos;ll send it straight to them. Your details stay the same.
        </p>
        {job.declined.length > 1 && (
          <p className="mt-2 text-body-sm text-ink-soft">
            Also couldn&apos;t take it: {job.declined.slice(1).map((d) => d.name).join(", ")}.
          </p>
        )}
      </div>
      {error && (
        <Notice tone="alarm" role="alert">
          {error}
        </Notice>
      )}
      {service && (
        <BusinessChoice
          service={service}
          point={pointOf(job)}
          exclude={job.declined.map((d) => d.slug)}
          chooseLabel="Send to"
          onChoose={(c) => act(() => chooseBusinessAction(job.id, c.slug, c.listingId))}
        />
      )}
      {confirmCancel ? (
        <div className="flex flex-col gap-2 rounded-card border border-line bg-white p-5 sm:flex-row sm:items-center">
          <p className="font-semibold sm:flex-1">Cancel this request?</p>
          <Button variant="danger" loading={pending} onClick={() => act(() => cancelRequestAction(job.id))} data-testid="confirm-cancel">
            Yes, cancel it
          </Button>
          <Button variant="secondary" onClick={() => setConfirmCancel(false)}>
            Keep it
          </Button>
        </div>
      ) : (
        <Button variant="tertiary" onClick={() => setConfirmCancel(true)} className="self-start" data-testid="cancel-request">
          Cancel request
        </Button>
      )}
    </section>
  );
}

function Cancelled({ job }: { job: CustomerJob }) {
  const name = job.business?.name ?? "The business";
  return (
    <section className={cardClass({ padding: "lg", className: "flex flex-col items-center text-center" })}>
      <span className="grid size-14 place-items-center rounded-card bg-oat text-ink-soft [&_svg]:size-7" aria-hidden>
        <CircleX />
      </span>
      <h2 className="heading-3 mt-4">
        {job.cancelledBy === "business"
          ? `${name} cancelled the appointment`
          : job.cancelledBy === "customer" && job.cancelReason
            ? "You cancelled this job"
            : job.cancelledBy === "customer" || !job.cancelledBy
              ? "You cancelled this request"
              : "This request was cancelled"}
      </h2>
      {job.cancelReason && <p className="mt-1 break-words">Reason: &ldquo;{job.cancelReason}&rdquo;</p>}
      <p className="mt-1 text-ink-soft">
        {job.cancelledBy === "business"
          ? "Sorry about that. Send a new request and choose another business."
          : "Businesses can no longer see it."}
      </p>
      <ButtonLink href={`/request?service=${job.service}`} className="mt-6">
        Ask for help again
      </ButtonLink>
    </section>
  );
}

function PriceCard({ job, first, estimate, when }: { job: CustomerJob; first: string; estimate?: string; when?: string | null }) {
  return (
    <div className={cardClass({ padding: "md" })}>
      <h3 className="heading-3">What you agreed</h3>
      <dl className="mt-3 space-y-2">
        <div className="flex justify-between gap-4">
          <dt className="text-ink-soft">{job.listing ? job.listing.name : "Price"}</dt>
          <dd className="price shrink-0 text-right font-bold">{job.listing ? listingPrice(job.listing) : "Agreed with you"}</dd>
        </div>
        {estimate && (
          <div className="flex justify-between gap-4">
            <dt className="text-ink-soft">Estimated</dt>
            <dd className="min-w-0 text-right font-bold">{estimate}</dd>
          </div>
        )}
        {when && (
          <div className="flex justify-between gap-4">
            <dt className="text-ink-soft">Appointment</dt>
            <dd className="min-w-0 text-right font-bold">{when}</dd>
          </div>
        )}
      </dl>
      <p className="mt-4 text-body-sm text-ink-soft">You pay {first} directly. LekkerFix doesn&apos;t take payments.</p>
    </div>
  );
}

// Accepted: the business will do the job and gave an estimated day or days.
// The exact time isn't agreed yet, so there's nothing for a calendar.
function Accepted({ job, service, business }: { job: CustomerJob; service?: Service; business: JobBusiness }) {
  const first = firstName(business.contactName);
  const estimate = job.estimate ? estimateText(job.estimate) : null;
  return (
    <section className="space-y-4" data-testid="job-accepted">
      {/* Blue, like the Accepted badge: accepted, but not an appointment yet. */}
      <div className="rounded-card bg-info-tint p-5 text-ink sm:p-7">
        <span className="grid size-12 place-items-center rounded-card bg-white text-info [&_svg]:size-7" aria-hidden>
          <CalendarRange />
        </span>
        <h2 className="heading-panel mt-4">{business.name} accepted your request</h2>
        {estimate && (
          <p className="mt-2">
            Estimated: <span className="font-bold">{estimate}</span>
            {job.estimate?.updatedAt && (
              <span className="block text-body-sm">Updated {formatDateTime(job.estimate.updatedAt)}</span>
            )}
          </p>
        )}
        <p className="mt-2">
          {estimate ? "This is an estimate, not an appointment yet. " : ""}
          {first} will contact you on <span className="whitespace-nowrap">{formatPhone(job.phone)}</span> to agree the exact time. You
          can also call, WhatsApp or message them below.
        </p>
      </div>

      <BusinessCard job={job} business={business} service={service} />
      <PriceCard job={job} first={first} estimate={estimate ?? undefined} />
      <BookingControls job={job} business={business.name} moving={false} accepted />
    </section>
  );
}

// A confirmed appointment, or a job the business marked completed.
function Booked({
  job,
  service,
  business,
  onReport,
}: {
  job: CustomerJob;
  service?: Service;
  business: JobBusiness;
  onReport: () => void;
}) {
  const first = firstName(business.contactName);
  const done = job.status === "done";
  const confirmed = done && job.completionConfirmedAt !== null;
  const appointment = job.appointment;
  const startsAt = appointment?.startsAt ?? null;
  const when = startsAt ? appointmentText(startsAt, appointment?.hours) : null;
  const { pending, error, act } = useAction();
  return (
    <section className="space-y-4">
      {/* Navy with a yellow icon, like the "Appointment confirmed" badge;
          green once the business marks it completed. */}
      <div
        className={`rounded-card p-5 sm:p-7 ${done ? "bg-leaf-tint text-leaf-ink" : "focus-on-dark bg-navy text-on-dark-soft"}`}
      >
        <span
          className={`grid size-12 place-items-center rounded-card [&_svg]:size-7 ${done ? "bg-white text-leaf" : "bg-white/10 text-sun"}`}
          aria-hidden
        >
          {done ? <CircleCheck /> : <CalendarCheck />}
        </span>
        <h2 className={`heading-panel mt-4 ${done ? "" : "text-on-dark"}`}>
          {confirmed
            ? "This job is done"
            : done
              ? `${business.name} marked this job as completed`
              : when
                ? `Appointment confirmed: ${when}`
                : `You're booked with ${business.name}`}
        </h2>
        <p className="mt-2">
          {confirmed ? (
            `How did ${first} do? Leave a review below to help others choose.`
          ) : done ? (
            "Is everything done? Confirm it, or tell us if something isn't right."
          ) : (
            <>
              {business.name} is coming then. {first} has your number (
              <span className="whitespace-nowrap">{formatPhone(job.phone)}</span>) and address.
            </>
          )}
        </p>
        {!done && startsAt && (
          <div className="mt-4 flex flex-wrap gap-3">
            <ButtonLink href={`/jobs/${job.id}/calendar`} variant="sun" iconStart={<CalendarPlus />}>
              Add to calendar
            </ButtonLink>
            <ButtonLink
              href={googleCalendarUrl({
                uid: job.id,
                title: `${business.name}: ${job.title}`,
                startsAt,
                hours: appointment?.hours ?? null,
                details: `${business.contactName}${business.phone ? `, ${formatPhone(business.phone)}` : ""}. LekkerFix request #${job.number}.`,
                location: [job.address, job.location.label].filter(Boolean).join(", "),
              })}
              target="_blank"
              rel="noreferrer"
              variant="on-dark-outline"
            >
              Google Calendar
            </ButtonLink>
          </div>
        )}
        {done && !confirmed && (
          <div className="mt-4 space-y-3">
            {error && (
              <Notice tone="alarm" role="alert">
                {error}
              </Notice>
            )}
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button loading={pending} iconStart={<Check />} onClick={() => act(() => confirmDoneAction(job.id))} data-testid="confirm-done">
                Yes, it&apos;s done
              </Button>
              {!job.complaint && (
                <Button variant="secondary" iconStart={<Flag />} onClick={onReport} data-testid="report-problem">
                  Report a problem
                </Button>
              )}
            </div>
          </div>
        )}
      </div>

      {!done && appointment?.move && <MoveNotice job={job} move={appointment.move} business={business.name} />}

      <BusinessCard job={job} business={business} service={service} />
      <PriceCard job={job} first={first} when={when} />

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

// Ask for a new time, or cancel the appointment with a reason. An accepted
// job without an appointment can only be cancelled (the time is agreed with
// the business first, by message or phone).
function BookingControls({
  job,
  business,
  moving,
  accepted = false,
}: {
  job: CustomerJob;
  business: string;
  moving: boolean;
  accepted?: boolean;
}) {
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
        <h3 className="heading-3">{accepted ? "Cancel this job?" : "Cancel this appointment?"}</h3>
        <p>
          {business} is told straight away.{" "}
          {accepted
            ? "If the estimated day doesn't suit you, a message or a call to agree another day is often easier."
            : "Asking for a new time is often easier for both of you."}
        </p>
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
            {accepted ? "Keep the job" : "Keep the appointment"}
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
        {!accepted && (
          <Button variant="secondary" iconStart={<CalendarClock />} onClick={() => setOpen("move")}>
            {moving ? "Ask for a different time" : "Need a different time?"}
          </Button>
        )}
        <Button variant="tertiary" iconStart={<CircleX />} onClick={() => setOpen("cancel")} className="self-start" data-testid="cancel-booking">
          {accepted ? "Cancel this job" : "Cancel appointment"}
        </Button>
      </div>
    </div>
  );
}

// Stars and a few words about the finished job. Shown with the
// business's profile, with the customer's first name.
function ReviewBox({ job, business }: { job: CustomerJob; business: JobBusiness }) {
  const [editing, setEditing] = useState(!job.review);
  const [rating, setRating] = useState(job.review?.rating ?? 0);
  const [body, setBody] = useState(job.review?.body ?? "");
  const { pending, error, act } = useAction();
  const words = ["", "Poor", "Not great", "OK", "Good", "Excellent"];

  if (!editing && job.review) {
    return (
      <section aria-labelledby="review-title" className={cardClass({ padding: "md", className: "space-y-3" })}>
        <h2 id="review-title" className="heading-3">
          Your review of {business.name}
        </h2>
        <Stars value={job.review.rating} className="size-7" />
        {job.review.body && <p className="whitespace-pre-line break-words">&ldquo;{job.review.body}&rdquo;</p>}
        <p className="text-body-sm text-ink-soft">Thank you. It shows on their profile with your first name.</p>
        <Button variant="tertiary" className="-ml-3" onClick={() => setEditing(true)}>
          Change my review
        </Button>
      </section>
    );
  }

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        act(() => reviewAction(job.id, rating, body), (r) => !r.error && setEditing(false));
      }}
      aria-labelledby="review-title"
      className={cardClass({ padding: "md", className: "space-y-4" })}
      data-testid="review-form"
    >
      <div>
        <h2 id="review-title" className="heading-3">
          How did {business.name} do?
        </h2>
        <p className="mt-1 text-ink-soft">Your review helps others choose. It shows on their profile with your first name.</p>
      </div>
      <fieldset>
        <legend className="label">Your rating</legend>
        <div className="flex flex-wrap items-center gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <label
              key={n}
              className="grid size-14 cursor-pointer place-items-center rounded-input has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-ink"
            >
              <input type="radio" name="rating" value={n} checked={rating === n} onChange={() => setRating(n)} className="sr-only" />
              <Star
                className={`size-10 ${n <= rating ? "fill-star text-star-edge" : "fill-none text-control"}`}
                strokeWidth={1.75}
                aria-hidden
              />
              <span className="sr-only">
                {n} {n === 1 ? "star" : "stars"}, {words[n]}
              </span>
            </label>
          ))}
          {rating > 0 && <span className="ml-2 font-bold">{words[rating]}</span>}
        </div>
      </fieldset>
      <label className="block">
        <span className="label">
          A few words <span className="font-normal text-ink-soft">(optional)</span>
        </span>
        <textarea
          rows={3}
          maxLength={1000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          className="input"
          placeholder="For example: Arrived on time, fixed it quickly and cleaned up."
        />
      </label>
      {error && (
        <Notice tone="alarm" role="alert">
          {error}
        </Notice>
      )}
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button type="submit" loading={pending} loadingText="Saving…" icon={<Star />}>
          {job.review ? "Save my review" : "Post my review"}
        </Button>
        {job.review && (
          <Button variant="secondary" onClick={() => setEditing(false)}>
            Never mind
          </Button>
        )}
      </div>
    </form>
  );
}

const MAX_COMPLAINT_PHOTO_CHARS = 380_000;

// Tell the LekkerFix team the business didn't do what it should. One per
// request; the team answers within 2 working days.
function ComplaintBox({
  job,
  business,
  open,
  setOpen,
}: {
  job: CustomerJob;
  business: JobBusiness;
  open: boolean;
  setOpen: (open: boolean) => void;
}) {
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const { pending, error, act } = useAction();
  const inputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const complaint = job.complaint;

  // Opened from "Report a problem" further up: bring the form into view.
  useEffect(() => {
    if (open) formRef.current?.scrollIntoView({ block: "start" });
  }, [open]);

  if (complaint) {
    const resolved = complaint.status === "resolved";
    return (
      <section aria-labelledby="complaint-title" className={cardClass({ padding: "md", className: "space-y-2" })} data-testid="complaint-status">
        <h2 id="complaint-title" className="heading-3 flex items-center gap-2">
          <Flag className="size-6 text-brand-700" aria-hidden />
          Complaint #{complaint.number}: {resolved ? "resolved" : "with our team"}
        </h2>
        <p className="text-ink-soft">
          {complaintReasonLabel(complaint.reason)}. Logged {formatDate(complaint.createdAt)}.
        </p>
        {resolved ? (
          <Notice tone="leaf" title="What we did">
            <p className="whitespace-pre-line break-words">{complaint.note || "Our team has dealt with it."}</p>
          </Notice>
        ) : (
          <p>We&apos;ll contact you within 2 working days on {formatPhone(job.phone)}{job.email ? ` or ${job.email}` : ""}.</p>
        )}
      </section>
    );
  }

  if (!open) {
    return (
      <div className="flex flex-wrap items-center gap-x-2 text-body-sm text-ink-soft">
        <span>Did {business.name} not do what they should?</span>
        <Button variant="tertiary" iconStart={<Flag />} onClick={() => setOpen(true)} className="-ml-2" data-testid="complaint-open">
          Log a complaint
        </Button>
      </div>
    );
  }

  async function addPhotos(files: File[]) {
    const room = MAX_COMPLAINT_PHOTOS - photos.length;
    const results = await Promise.allSettled(files.slice(0, room).map((f) => shrinkPhoto(f, MAX_COMPLAINT_PHOTO_CHARS)));
    const added = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
    setPhotoError(added.length < results.length ? "We couldn't read that photo. Try a JPG or PNG." : null);
    setPhotos((p) => [...p, ...added].slice(0, MAX_COMPLAINT_PHOTOS));
  }

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        act(() => complaintAction(job.id, { reason, details, photos }), (r) => setFields(r.fields ?? {}));
      }}
      aria-labelledby="complaint-title"
      className="space-y-5 rounded-card border-2 border-brand-600 bg-white p-5 sm:p-6"
      data-testid="complaint-form"
    >
      <div>
        <h2 id="complaint-title" className="heading-3 flex items-center gap-2">
          <Flag className="size-6 text-brand-700" aria-hidden />
          Log a complaint about {business.name}
        </h2>
        <p className="mt-1 text-ink-soft">
          It goes to the LekkerFix team, not to {business.name}. We look into every complaint and contact you within 2
          working days.
        </p>
      </div>
      <fieldset>
        <legend className="label">What went wrong?</legend>
        <div className="grid gap-2">
          {complaintReasons.map((r) => (
            <label
              key={r.value}
              className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-input border-2 px-4 py-2.5 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-ink ${
                reason === r.value ? "border-brand-600 bg-brand-50" : "border-control bg-white hover:border-brand-600"
              }`}
            >
              <input type="radio" name="reason" value={r.value} checked={reason === r.value} onChange={() => setReason(r.value)} className="size-5 accent-brand-600" />
              <span className="font-semibold">{r.label}</span>
            </label>
          ))}
        </div>
        {fields.reason && <p className="field-error mt-2">{fields.reason}</p>}
      </fieldset>
      <label className="block">
        <span className="label">Tell us what happened</span>
        <textarea
          rows={4}
          maxLength={2000}
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          className="input"
          aria-invalid={fields.details ? true : undefined}
          placeholder="For example: We agreed on Tuesday at 9:00. Nobody came and they don't answer the phone."
        />
        {fields.details && <span className="field-error mt-2">{fields.details}</span>}
      </label>
      <div>
        <p className="label">
          Photos <span className="font-normal text-ink-soft">(optional, up to {MAX_COMPLAINT_PHOTOS})</span>
        </p>
        {photos.length > 0 && (
          <ul className="mb-3 flex flex-wrap gap-2">
            {photos.map((src, i) => (
              <li key={i} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt={`Photo ${i + 1}`} className="size-24 rounded-input border border-line object-cover" />
                <button
                  type="button"
                  onClick={() => setPhotos((p) => p.filter((_, j) => j !== i))}
                  className="absolute -right-2 -top-2 grid size-9 place-items-center rounded-input border border-line bg-white shadow-card"
                  aria-label={`Remove photo ${i + 1}`}
                >
                  <X className="size-5" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
        {photos.length < MAX_COMPLAINT_PHOTOS && (
          <Button variant="secondary" iconStart={<Camera />} onClick={() => inputRef.current?.click()}>
            Add photos
          </Button>
        )}
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          tabIndex={-1}
          aria-hidden
          className="sr-only"
          onChange={(e) => {
            const files = [...(e.target.files ?? [])];
            e.target.value = "";
            if (files.length) addPhotos(files);
          }}
        />
        {(photoError || fields.photos) && <p className="field-error mt-2">{photoError ?? fields.photos}</p>}
      </div>
      {error && (
        <Notice tone="alarm" role="alert">
          {error}
        </Notice>
      )}
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button type="submit" loading={pending} loadingText="Sending…" data-testid="complaint-submit">
          Send to the LekkerFix team
        </Button>
        <Button variant="secondary" onClick={() => setOpen(false)}>
          Never mind
        </Button>
      </div>
    </form>
  );
}

// What was asked for, for reference, under everything else.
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
            <span>{whenText(job, booking)}</span>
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
