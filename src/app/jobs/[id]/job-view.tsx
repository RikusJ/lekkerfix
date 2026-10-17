"use client";

import { useEffect, useState, useSyncExternalStore, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarClock, Check, Clock, Copy, Link2, Loader2, MapPin, Phone, Siren, Users } from "lucide-react";
import { getService, proNoun, type Service } from "@/lib/data";
import { formatDateTime, frequencyLabel, jobStatusLabels, urgencyLabel, whenText } from "@/lib/jobs";
import { distanceKm } from "@/lib/places";
import { listingPrice, quotePrice, quoteTypeLabels } from "@/lib/prices";
import type { CustomerJob } from "@/lib/types";
import { useCatalog } from "@/components/catalog-provider";
import { Avatar } from "@/components/avatar";
import { formatKm } from "@/components/pro-card";
import { VerifiedBadges } from "@/components/verified-badges";
import { acceptQuoteAction, askEveryoneAction, cancelRequestAction } from "./actions";

type JobQuote = CustomerJob["quotes"][number];

// How often an open request checks for new quotes.
const REFRESH_MS = 20_000;

function firstName(name: string) {
  return name.trim().split(/\s+/)[0] ?? name;
}

export function JobView({ job, fresh }: { job: CustomerJob; fresh: boolean }) {
  const catalog = useCatalog();
  const router = useRouter();
  const service = getService(catalog, job.service);
  const accepted = job.quotes.find((q) => q.status === "accepted");

  // New quotes show up without reloading while the request is open.
  useEffect(() => {
    if (job.status !== "open") return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [job.status, router]);

  return (
    <div className="space-y-6">
      <SaveLink fresh={fresh} number={job.number} />
      <Summary job={job} service={service} />
      {job.status === "open" && <Offers job={job} service={service} />}
      {(job.status === "booked" || job.status === "done") && accepted && (
        <Booked job={job} service={service} quote={accepted} />
      )}
      {job.status === "cancelled" && (
        <section className="rounded-3xl bg-white p-6 text-center ring-1 ring-line">
          <h2 className="text-xl font-semibold">You cancelled this request</h2>
          <p className="mt-1 text-sm text-ink-soft">Pros can no longer see it or send quotes.</p>
          <Link href="/request" className="mt-5 inline-block rounded-full bg-ink px-6 py-3 font-semibold text-white">
            Start a new request
          </Link>
        </section>
      )}
    </div>
  );
}

const noSubscribe = () => () => {};

// Customers don't have accounts, so this page's link is how they get back.
function SaveLink({ fresh, number }: { fresh: boolean; number: number }) {
  const [copied, setCopied] = useState(false);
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
      setCopied(false);
    }
  }

  return (
    <div className={`rounded-3xl p-5 sm:p-6 ${fresh ? "bg-emerald-600 text-white" : "bg-white ring-1 ring-line"}`}>
      {fresh && (
        <p className="flex items-center gap-2 text-lg font-semibold">
          <Check className="size-5 shrink-0" /> Request #{number} sent
        </p>
      )}
      <p className={`flex items-start gap-2 text-sm ${fresh ? "mt-1 text-white/90" : "text-ink-soft"}`}>
        <Link2 className="mt-0.5 size-4 shrink-0" />
        <span>
          Save this page&apos;s link. It&apos;s your private way back to see quotes and book, and anyone with it can
          see this request.
        </span>
      </p>
      {url && (
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <code
            className={`min-w-0 flex-1 truncate rounded-xl px-3 py-2.5 text-xs ${fresh ? "bg-white/15" : "bg-canvas"}`}
          >
            {url}
          </code>
          <button
            type="button"
            onClick={copy}
            className={`inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold ${
              fresh ? "bg-white text-emerald-700 hover:bg-emerald-50" : "ring-1 ring-line hover:ring-ink/30"
            }`}
          >
            {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
            {copied ? "Copied" : "Copy link"}
          </button>
        </div>
      )}
    </div>
  );
}

function Summary({ job, service }: { job: CustomerJob; service?: Service }) {
  const badge = job.visit ? frequencyLabel(job.visit.frequency) : urgencyLabel(job.urgency);
  const booking = service?.booking ?? "callout";
  return (
    <section className="rounded-3xl bg-white p-5 ring-1 ring-line sm:p-8">
      <div className="flex flex-wrap items-center gap-2 text-sm text-ink-soft">
        <span>Request #{job.number}</span>
        <span>·</span>
        <span>{service?.name ?? "Home service"}</span>
        {job.urgency === "emergency" ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 font-medium text-red-700">
            <Siren className="size-3.5" /> Emergency
          </span>
        ) : (
          badge && <span className="rounded-full bg-canvas px-2 py-0.5">{badge}</span>
        )}
        <span className="rounded-full bg-canvas px-2 py-0.5 font-medium text-ink">{jobStatusLabels[job.status]}</span>
      </div>
      <h1 className="mt-2 break-words text-2xl font-semibold tracking-tight sm:text-3xl">{job.title}</h1>
      {job.listing && (
        <p className="mt-2 text-sm">
          Booking <span className="font-medium">{job.listing.name}</span> at {listingPrice(job.listing)}
          {job.requested && <> with {job.requested.name}</>}
        </p>
      )}
      {job.description && <p className="mt-2 whitespace-pre-line break-words text-ink-soft">{job.description}</p>}
      <ul className="mt-3 space-y-1.5 text-sm text-ink-soft">
        <li className="flex items-start gap-1.5">
          <MapPin className="mt-0.5 size-4 shrink-0" />
          <span className="min-w-0 break-words">{[job.address, job.location.label].filter(Boolean).join(", ")}</span>
        </li>
        {job.urgency !== "emergency" && (
          <li className="flex items-start gap-1.5">
            <CalendarClock className="mt-0.5 size-4 shrink-0" />
            <span>
              {whenText(job, booking)}
              {booking === "quote" && !job.listing && ". Final price confirmed on site"}
            </span>
          </li>
        )}
        <li className="flex items-start gap-1.5">
          <Clock className="mt-0.5 size-4 shrink-0" />
          <span>Sent {formatDateTime(job.createdAt)}</span>
        </li>
      </ul>
      {job.photos.length > 0 && (
        <div className="mt-4 flex gap-2 overflow-x-auto">
          {job.photos.map((src, i) => (
            <a key={i} href={src} target="_blank" rel="noreferrer" className="shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt={`Photo ${i + 1}`} className="size-20 rounded-xl object-cover" />
            </a>
          ))}
        </div>
      )}
    </section>
  );
}

function Offers({ job, service }: { job: CustomerJob; service?: Service }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const plural = proNoun(service, true);
  const quotes = job.quotes.filter((q) => q.status === "sent");
  const requested = job.requested;

  function act(action: () => Promise<{ error?: string }>) {
    setError(null);
    start(async () => {
      const result = await action();
      if (result.error) setError(result.error);
    });
  }

  const waiting = requested
    ? `Sent to ${requested.name} only. You'll see their reply here.`
    : job.requestedGone
      ? `The pro you asked is no longer on LekkerFix. Ask other ${plural} instead.`
      : job.matching > 0
        ? `Sent to ${job.matching} ${job.matching === 1 ? proNoun(service) : plural} near you. Quotes appear here as they come in.`
        : `No ${plural} cover your area for this yet. Your request stays open, and new ${plural} who join will see it.`;

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-xl font-semibold">
          {requested && job.listing ? `Reply from ${requested.name}` : `Quotes (${quotes.length})`}
        </h2>
        {quotes.length > 0 && <p className="text-sm text-ink-soft">Accept one to book. You pay the pro directly.</p>}
      </div>

      {error && (
        <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          {error}
        </p>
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

      <div className="flex items-start gap-3 rounded-2xl border border-dashed border-line bg-white p-5 text-sm text-ink-soft">
        <Loader2 className="mt-0.5 size-5 shrink-0 animate-spin text-brand-500 [animation-duration:2s]" />
        <span>
          {waiting} This page updates by itself.
        </span>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:justify-between">
        {requested || job.requestedGone ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => act(() => askEveryoneAction(job.id))}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold ring-1 ring-line hover:ring-ink/30 disabled:opacity-50"
          >
            <Users className="size-4" /> Ask other {plural} too
          </button>
        ) : (
          <span />
        )}
        {confirmCancel ? (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span>Cancel this request?</span>
            <button
              type="button"
              disabled={pending}
              onClick={() => act(() => cancelRequestAction(job.id))}
              className="rounded-full bg-red-600 px-4 py-2 font-semibold text-white hover:bg-red-700 disabled:opacity-50"
            >
              Yes, cancel it
            </button>
            <button type="button" onClick={() => setConfirmCancel(false)} className="rounded-full px-4 py-2 font-medium ring-1 ring-line">
              Keep it
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmCancel(true)}
            className="rounded-full px-5 py-2.5 text-sm font-medium text-ink-soft hover:text-red-700"
          >
            Cancel request
          </button>
        )}
      </div>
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
  const km = kmFrom(job, quote);
  return (
    <article className="rounded-3xl bg-white p-5 ring-1 ring-line sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div className="flex min-w-0 flex-1 gap-4">
          <Avatar name={business.name} color={business.color} size="size-12 text-base" />
          <div className="min-w-0 flex-1 space-y-1.5">
            {business.listed ? (
              <Link href={`/pros/${business.slug}`} className="block text-lg font-semibold leading-snug hover:underline">
                {business.name}
              </Link>
            ) : (
              <p className="text-lg font-semibold leading-snug">{business.name}</p>
            )}
            <p className="text-sm text-ink-soft">
              {business.contactName}
              {business.yearsExperience ? ` · ${business.yearsExperience} years experience` : ""}
            </p>
            <p className="flex items-center gap-1 text-sm text-ink-soft">
              <MapPin className="size-4 shrink-0" />
              {km !== undefined ? `${business.base}, ${formatKm(km)} away` : `Based in ${business.base}`}
            </p>
            <VerifiedBadges business={business} compact />
          </div>
        </div>
        <div className="border-t border-line pt-3 sm:border-0 sm:pt-0 sm:text-right">
          <p className="text-xs text-ink-soft">{quoteTypeLabels[quote.priceType]}</p>
          <p className="text-2xl font-semibold">{quotePrice(quote)}</p>
          {quote.available && (
            <p className="inline-flex items-center gap-1 text-sm text-ink-soft">
              <Clock className="size-4 shrink-0" /> {quote.available}
            </p>
          )}
        </div>
      </div>

      {quote.message && (
        <blockquote className="mt-4 whitespace-pre-line break-words rounded-2xl bg-canvas p-4 text-sm">
          &ldquo;{quote.message}&rdquo;
        </blockquote>
      )}
      {quote.priceType === "callout" && (
        <p className="mt-3 text-xs text-ink-soft">This is the call-out fee. Labour and parts are quoted on site.</p>
      )}
      {quote.priceType === "estimate" && (
        <p className="mt-3 text-xs text-ink-soft">An estimate. The final price is agreed with you before work starts.</p>
      )}

      {confirming ? (
        <div className="mt-5 rounded-2xl bg-brand-50 p-4">
          <p className="text-sm">
            Book <span className="font-semibold">{business.name}</span> for {quotePrice(quote)}? We&apos;ll share your
            name, number and address with them, and close the other quotes.
          </p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              disabled={pending}
              onClick={onAccept}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-brand-500 px-6 py-3 font-semibold text-white hover:bg-brand-600 disabled:opacity-50"
            >
              {pending ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
              Yes, book {firstName(business.contactName)}
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="rounded-full px-6 py-3 font-medium ring-1 ring-line hover:ring-ink/30"
            >
              Not yet
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="mt-5 w-full rounded-full bg-brand-500 px-6 py-3 font-semibold text-white hover:bg-brand-600"
        >
          Accept and book
        </button>
      )}
    </article>
  );
}

function Booked({ job, service, quote }: { job: CustomerJob; service?: Service; quote: JobQuote }) {
  const { business } = quote;
  const first = firstName(business.contactName);
  const done = job.status === "done";
  const stages = ["Requested", "Booked", "Done"];
  const current = done ? 3 : 2;
  return (
    <section className="space-y-6">
      <div className="rounded-3xl bg-emerald-600 p-6 text-white sm:p-8">
        <span className="grid size-10 place-items-center rounded-full bg-white/20">
          <Check className="size-6" />
        </span>
        <h2 className="mt-4 text-2xl font-semibold">
          {done ? `${business.name} marked this job as done` : `You're booked with ${business.name}`}
        </h2>
        <p className="mt-1 text-white/85">
          {done
            ? `Something not right? Call ${first} on the number below.`
            : `${first} has your number and address, and will call you on ${job.phone} to confirm the time.`}
        </p>
      </div>

      <ol className="grid grid-cols-3 gap-2 rounded-3xl bg-white p-4 ring-1 ring-line sm:p-5">
        {stages.map((s, i) => (
          <li key={s} className="text-center">
            <span
              className={`mx-auto grid size-8 place-items-center rounded-full text-sm font-semibold ${
                i < current ? "bg-emerald-600 text-white" : i === current ? "bg-brand-500 text-white" : "bg-canvas text-ink-soft"
              }`}
            >
              {i < current ? <Check className="size-4" /> : i + 1}
            </span>
            <span className={`mt-2 block text-xs ${i === current ? "font-semibold" : "text-ink-soft"}`}>{s}</span>
          </li>
        ))}
      </ol>

      <div className="flex flex-col gap-4 rounded-3xl bg-white p-6 ring-1 ring-line sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <Avatar name={business.name} color={business.color} />
          <div className="min-w-0">
            <p className="font-semibold">{business.name}</p>
            <p className="text-sm text-ink-soft">
              {business.contactName} · {service?.pro ?? "Pro"}
            </p>
          </div>
        </div>
        {quote.phone && (
          <a
            href={`tel:${quote.phone.replace(/[^\d+]/g, "")}`}
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white hover:bg-ink/85"
          >
            <Phone className="size-4" /> {quote.phone}
          </a>
        )}
      </div>

      <div className="rounded-3xl bg-white p-6 text-sm ring-1 ring-line">
        <h3 className="font-semibold">What you agreed</h3>
        <dl className="mt-3 space-y-1">
          <div className="flex justify-between gap-4">
            <dt className="text-ink-soft">{quoteTypeLabels[quote.priceType]}</dt>
            <dd className="shrink-0 text-right font-medium">{quotePrice(quote)}</dd>
          </div>
          {quote.available && (
            <div className="flex justify-between gap-4">
              <dt className="text-ink-soft">When</dt>
              <dd className="min-w-0 text-right font-medium">{quote.available}</dd>
            </div>
          )}
        </dl>
        {quote.message && <p className="mt-3 whitespace-pre-line break-words text-ink-soft">&ldquo;{quote.message}&rdquo;</p>}
        <p className="mt-4 text-ink-soft">You pay {first} directly. LekkerFix doesn&apos;t take payments yet.</p>
      </div>
    </section>
  );
}
