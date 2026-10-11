"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  CalendarClock,
  Check,
  ChevronDown,
  Clock,
  CreditCard,
  Loader2,
  Lock,
  MapPin,
  MessageSquare,
  Phone,
  Siren,
  X,
} from "lucide-react";
import { getService, type Service } from "@/lib/data";
import {
  bookingFor,
  fixedJobFor,
  formatDay,
  frequencyLabel,
  jobsSnapshot,
  jobTitle,
  parseJob,
  proNoun,
  quotesFor,
  saveJob,
  subscribeJobs,
  urgencyLabel,
  whenText,
  type Job,
  type PriceLine,
  type Quote,
  type QuoteKind,
} from "@/lib/jobs";
import { formatMoney } from "@/lib/config";
import { Avatar } from "@/components/avatar";
import { RatingLine } from "@/components/stars";
import { VerifiedBadges } from "@/components/verified-badges";

export function JobView() {
  const { id } = useParams<{ id: string }>();
  const snapshot = useSyncExternalStore(subscribeJobs, jobsSnapshot, () => null);

  if (snapshot === null) return <div className="h-96 animate-pulse rounded-3xl bg-white" />;

  const job = parseJob(snapshot, id);
  if (!job) {
    return (
      <div className="rounded-3xl bg-white p-8 text-center ring-1 ring-line">
        <h1 className="text-2xl font-semibold">We can&apos;t find job #{id}</h1>
        <p className="mt-2 text-ink-soft">In this prototype, jobs are saved in the browser they were created in.</p>
        <Link href="/request" className="mt-6 inline-block rounded-full bg-ink px-6 py-3 font-semibold text-white">
          Start a new request
        </Link>
      </div>
    );
  }

  return <JobDetail job={job} />;
}

function money(amount: number, max?: number) {
  return max !== undefined && max !== amount ? `${formatMoney(amount)} to ${formatMoney(max)}` : formatMoney(amount);
}

function kmText(km: number) {
  if (km < 1) return "under 1 km away";
  return `${km < 10 ? km.toFixed(1).replace(/\.0$/, "") : Math.round(km)} km away`;
}

function isRecurring(job: Job) {
  return Boolean(job.visit && job.visit.frequency !== "once");
}

function firstName(name: string) {
  return name.split(" ")[0];
}

function JobDetail({ job }: { job: Job }) {
  const service = getService(job.service);
  const quotes = quotesFor(job);
  const accepted = quotes.find((q) => q.id === job.acceptedQuoteId || q.pro.slug === job.acceptedPro);
  const [paying, setPaying] = useState<Quote | null>(null);

  return (
    <div className="space-y-6">
      <JobSummary job={job} service={service} />

      {accepted && job.paidAt ? (
        <Booked job={job} service={service} quote={accepted} />
      ) : (
        <Offers job={job} service={service} quotes={quotes} onAccept={setPaying} />
      )}

      {paying && (
        <PaymentSheet
          job={job}
          quote={paying}
          onClose={() => setPaying(null)}
          onPaid={() => {
            saveJob({ ...job, acceptedQuoteId: paying.id, acceptedPro: paying.pro.slug, paidAt: new Date().toISOString() });
            setPaying(null);
          }}
        />
      )}
    </div>
  );
}

function JobSummary({ job, service }: { job: Job; service?: Service }) {
  const booking = bookingFor(job);
  const badge = job.visit ? frequencyLabel(job.visit.frequency) : urgencyLabel(job.urgency);
  return (
    <section className="rounded-3xl bg-white p-5 ring-1 ring-line sm:p-8">
      <div className="flex flex-wrap items-center gap-2 text-sm text-ink-soft">
        <span>Job #{job.id}</span>
        <span>·</span>
        <span>{service?.name ?? "Home service"}</span>
        {job.urgency === "emergency" ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 font-medium text-red-700">
            <Siren className="size-3.5" /> Emergency
          </span>
        ) : (
          badge && <span className="rounded-full bg-canvas px-2 py-0.5">{badge}</span>
        )}
      </div>
      <h1 className="mt-2 break-words text-2xl font-semibold tracking-tight sm:text-3xl">{jobTitle(job)}</h1>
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
              {whenText(job)}
              {booking === "quote" && !fixedJobFor(job) && ". Final price confirmed on site"}
            </span>
          </li>
        )}
      </ul>
      {job.photos.length > 0 && (
        <div className="mt-4 flex gap-2 overflow-x-auto">
          {job.photos.map((src, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={i} src={src} alt={`Photo ${i + 1}`} className="size-20 shrink-0 rounded-xl object-cover" />
          ))}
        </div>
      )}
    </section>
  );
}

function kindOf(job: Job): QuoteKind {
  return fixedJobFor(job) ? "fixed" : bookingFor(job);
}

function Offers({
  job,
  service,
  quotes,
  onAccept,
}: {
  job: Job;
  service?: Service;
  quotes: Quote[];
  onAccept: (q: Quote) => void;
}) {
  // Quotes arrive one by one, as they would from real pros.
  const [visible, setVisible] = useState(0);
  const delays = quotes.map((q) => q.delayMs).join(",");
  useEffect(() => {
    if (!delays) return;
    const timers = delays
      .split(",")
      .map((ms, i) => setTimeout(() => setVisible((v) => Math.max(v, i + 1)), Number(ms)));
    return () => timers.forEach(clearTimeout);
  }, [delays]);

  const kind = kindOf(job);
  const noun = proNoun(service);
  const plural = proNoun(service, true);
  const shown = Math.min(visible, quotes.length);
  const waiting = shown < quotes.length;

  const heading =
    kind === "fixed"
      ? `Your ${noun}`
      : kind === "visit"
        ? `Available ${plural} (${shown})`
        : `Quotes (${shown})`;
  const doneNote =
    kind === "visit"
      ? "Pick one to book. No charge until you do."
      : kind === "quote"
        ? "Compare estimates. The final price is agreed on site."
        : kind === "callout"
          ? "Compare and accept one. No charge until you do."
          : undefined;
  const waitingNote =
    kind === "fixed"
      ? `Finding an available ${noun} near you…`
      : job.urgency === "emergency"
        ? "Alerting emergency pros near you…"
        : kind === "visit"
          ? `Checking which ${plural} are free${job.visit?.date ? ` on ${formatDay(job.visit.date)}` : ""}…`
          : `Sent to ${plural} near you. ${shown === 0 ? "First quotes usually arrive within minutes." : "More quotes on the way…"}`;

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-xl font-semibold">{heading}</h2>
        {doneNote && !waiting && quotes.length > 0 && <p className="text-sm text-ink-soft">{doneNote}</p>}
      </div>

      {quotes.slice(0, shown).map((q) => (
        <QuoteCard key={q.id} job={job} quote={q} onAccept={() => onAccept(q)} />
      ))}

      {waiting && (
        <div className="flex items-center gap-3 rounded-2xl border border-dashed border-line bg-white p-5 text-sm text-ink-soft">
          <Loader2 className="size-5 shrink-0 animate-spin text-brand-500" />
          {waitingNote}
        </div>
      )}

      {quotes.length === 0 && (
        <div className="rounded-2xl border border-dashed border-line bg-white p-5 text-sm text-ink-soft">
          No {plural} are taking requests in {job.location.label || "your area"} right now. We&apos;ll text {job.phone} as
          soon as one is free.
        </div>
      )}
    </section>
  );
}

const priceLabels: Record<QuoteKind, string> = {
  fixed: "Fixed price",
  callout: "Estimated total",
  visit: "Per visit",
  quote: "Estimate",
};

const breakdownNotes: Record<QuoteKind, string> = {
  fixed: "",
  callout: "If the job turns out bigger, your pro must send an updated quote for you to approve first.",
  visit: "Paid per visit. You can move or cancel a visit up to 24 hours before at no cost.",
  quote: "This is an estimate. The final price is agreed at the site visit, before any work starts.",
};

function acceptText(quote: Quote) {
  switch (quote.kind) {
    case "fixed":
      return `Book for ${formatMoney(quote.total)}`;
    case "visit":
      return `Book and pay ${formatMoney(quote.payNow)}`;
    case "quote":
      return `Accept and pay ${formatMoney(quote.payNow)} deposit`;
    default:
      return `Accept and pay ${formatMoney(quote.payNow)} call-out`;
  }
}

function QuoteCard({ job, quote, onAccept }: { job: Job; quote: Quote; onAccept: () => void }) {
  const { pro } = quote;
  const [open, setOpen] = useState(false);
  const range = quote.totalMax !== undefined;
  return (
    <article className="animate-[fadeIn_.4s_ease-out] rounded-3xl bg-white p-5 ring-1 ring-line sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div className="flex min-w-0 flex-1 gap-4">
          <Avatar name={pro.name} color={pro.color} size="size-12 text-base" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <Link href={`/pros/${pro.slug}`} className="block text-lg font-semibold leading-snug hover:underline">
              {pro.business}
            </Link>
            <RatingLine rating={pro.rating} count={pro.reviewCount} />
            <p className="flex items-center gap-1 text-sm text-ink-soft">
              <MapPin className="size-4 shrink-0" />
              {quote.km !== undefined ? `${pro.base}, ${kmText(quote.km)}` : `Based in ${pro.base}`}
            </p>
            <VerifiedBadges pro={pro} compact />
          </div>
        </div>
        <div className="border-t border-line pt-3 sm:border-0 sm:pt-0 sm:text-right">
          <p className="text-xs text-ink-soft">{priceLabels[quote.kind]}</p>
          <p className={`font-semibold ${range ? "text-xl" : "text-2xl"}`}>{money(quote.total, quote.totalMax)}</p>
          {quote.perMonth !== undefined && job.visit && (
            <p className="text-sm text-ink-soft">
              {frequencyLabel(job.visit.frequency)}, about {formatMoney(quote.perMonth)} a month
            </p>
          )}
          <p className="inline-flex items-center gap-1 text-sm text-ink-soft">
            <Clock className="size-4 shrink-0" /> {quote.arrival}
          </p>
        </div>
      </div>

      <blockquote className="mt-4 rounded-2xl bg-canvas p-4 text-sm">&ldquo;{quote.message}&rdquo;</blockquote>

      {quote.kind !== "fixed" && (
        <>
          <button
            type="button"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-ink-soft hover:text-ink"
          >
            Price breakdown <ChevronDown className={`size-4 transition ${open ? "rotate-180" : ""}`} />
          </button>
          {open && (
            <dl className="mt-2 space-y-1 text-sm">
              {quote.lines.map((line) => (
                <Line key={line.label} line={line} />
              ))}
              {quote.kind === "quote" && (
                <Line line={{ label: "Deposit to book (part of the total)", amount: quote.payNow }} />
              )}
              <p className="pt-1 text-xs text-ink-soft">{breakdownNotes[quote.kind]}</p>
            </dl>
          )}
        </>
      )}

      <div className="mt-5 flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          onClick={onAccept}
          className="flex-1 rounded-full bg-brand-500 px-6 py-3 font-semibold text-white hover:bg-brand-600"
        >
          {acceptText(quote)}
        </button>
        <button
          type="button"
          className="rounded-full px-6 py-3 font-medium text-ink ring-1 ring-line hover:ring-ink/30"
          title="Chat is part of the next version"
        >
          <MessageSquare className="mr-1.5 inline size-4" /> Ask a question
        </button>
      </div>
    </article>
  );
}

function Line({ line }: { line: PriceLine }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-ink-soft">{line.label}</dt>
      <dd className="shrink-0 text-right font-medium">{money(line.amount, line.max)}</dd>
    </div>
  );
}

// What is paid now and what happens to the rest, per kind of booking.
function paymentTerms(job: Job, quote: Quote) {
  const first = firstName(quote.pro.name);
  switch (quote.kind) {
    case "fixed":
      return {
        label: "Fixed price",
        note: isRecurring(job)
          ? `Held securely and released to ${first} after the first visit. Later visits are paid after each one.`
          : `Held securely and released to ${first} when the job is done.`,
      };
    case "visit":
      return {
        label: isRecurring(job) ? "First visit" : "Visit",
        note: isRecurring(job)
          ? `Held securely and released to ${first} after the visit. After that you pay ${formatMoney(quote.total)} after each visit.`
          : `Held securely and released to ${first} after the visit.`,
      };
    case "quote":
      return {
        label: "Deposit",
        note: `Held securely until the work starts. The balance, about ${money(
          quote.total - quote.payNow,
          quote.totalMax !== undefined ? quote.totalMax - quote.payNow : undefined,
        )}, is due when the job is done, once the price is confirmed on site.`,
      };
    default:
      return {
        label: job.urgency === "emergency" ? "Emergency call-out fee" : "Call-out fee",
        note: `The rest (about ${formatMoney(quote.total - quote.payNow)}) is paid in the app when the job is done.`,
      };
  }
}

function PaymentSheet({
  job,
  quote,
  onClose,
  onPaid,
}: {
  job: Job;
  quote: Quote;
  onClose: () => void;
  onPaid: () => void;
}) {
  const [processing, setProcessing] = useState(false);
  const terms = paymentTerms(job, quote);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-0 sm:items-center sm:p-4" role="dialog" aria-modal>
      <div className="max-h-full w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-6 sm:rounded-3xl">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-xl font-semibold">Confirm booking</h2>
            <p className="text-sm text-ink-soft">
              {quote.pro.business} · {quote.arrival}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1 hover:bg-canvas">
            <X className="size-5" />
          </button>
        </div>

        <div className="mt-5 rounded-2xl bg-canvas p-4">
          <div className="flex justify-between gap-4 font-semibold">
            <span>{terms.label}</span>
            <span>{formatMoney(quote.payNow)}</span>
          </div>
          <p className="mt-1 text-sm text-ink-soft">{terms.note}</p>
        </div>

        <div className="mt-5 space-y-3">
          <label className="block">
            <span className="label">Card number</span>
            <div className="relative">
              <CreditCard className="absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-soft" />
              <input className="input pl-12" defaultValue="4242 4242 4242 4242" inputMode="numeric" />
            </div>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="label">Expiry</span>
              <input className="input" defaultValue="12 / 28" />
            </label>
            <label className="block">
              <span className="label">CVC</span>
              <input className="input" defaultValue="123" />
            </label>
          </div>
        </div>

        <button
          type="button"
          disabled={processing}
          onClick={() => {
            setProcessing(true);
            setTimeout(onPaid, 1200);
          }}
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-ink px-6 py-3.5 font-semibold text-white hover:bg-ink/85 disabled:opacity-60"
        >
          {processing ? <Loader2 className="size-5 animate-spin" /> : <Lock className="size-4" />}
          Pay {formatMoney(quote.payNow)}
        </button>
        <p className="mt-3 text-center text-xs text-ink-soft">Prototype: no real payment is taken.</p>
      </div>
    </div>
  );
}

function bookedStages(job: Job, kind: QuoteKind) {
  const booking = bookingFor(job);
  const second = kind === "fixed" ? "Booked" : booking === "visit" ? "Booked" : "Quote accepted";
  if (booking === "visit") {
    return isRecurring(job)
      ? ["Requested", second, "First visit", "Visit done", "Review"]
      : ["Requested", second, "Visit day", "Done", "Review"];
  }
  if (booking === "quote") {
    return kind === "fixed"
      ? ["Requested", second, "Work starts", "Work done", "Review"]
      : ["Requested", second, "Site visit", "Work done", "Review"];
  }
  return ["Requested", second, "Pro on the way", "Job done", "Review"];
}

function bookedText(job: Job, quote: Quote) {
  const first = firstName(quote.pro.name);
  const booking = bookingFor(job);
  if (booking === "visit") {
    const when =
      job.visit && isRecurring(job)
        ? `First visit ${quote.arrival}. Then ${frequencyLabel(job.visit.frequency).toLowerCase()}, same time.`
        : `${quote.arrival}.`;
    return `${when} We'll text ${job.phone} the day before.`;
  }
  if (booking === "quote") {
    return quote.kind === "fixed"
      ? `${quote.arrival}. We'll text ${job.phone} the day before.`
      : `${quote.arrival}. ${first} will confirm the final price before any work starts.`;
  }
  return `${quote.arrival}. We'll text ${job.phone} when ${first} is on the way.`;
}

function Booked({ job, service, quote }: { job: Job; service?: Service; quote: Quote }) {
  const { pro } = quote;
  const stages = bookedStages(job, quote.kind);
  const current = 2;
  return (
    <section className="space-y-6">
      <div className="rounded-3xl bg-emerald-600 p-6 text-white sm:p-8">
        <span className="grid size-10 place-items-center rounded-full bg-white/20">
          <Check className="size-6" />
        </span>
        <h2 className="mt-4 text-2xl font-semibold">You&apos;re booked with {pro.name}</h2>
        <p className="mt-1 text-white/85">{bookedText(job, quote)}</p>
      </div>

      <ol className="grid grid-cols-5 gap-1 rounded-3xl bg-white p-4 ring-1 ring-line sm:gap-2 sm:p-5">
        {stages.map((s, i) => (
          <li key={s} className="text-center">
            <span
              className={`mx-auto grid size-8 place-items-center rounded-full text-sm font-semibold ${
                i < current ? "bg-emerald-600 text-white" : i === current ? "bg-brand-500 text-white" : "bg-canvas text-ink-soft"
              }`}
            >
              {i < current ? <Check className="size-4" /> : i + 1}
            </span>
            <span className={`mt-2 block text-[11px] leading-tight sm:text-xs ${i === current ? "font-semibold" : "text-ink-soft"}`}>
              {s}
            </span>
          </li>
        ))}
      </ol>

      <div className="flex flex-col gap-4 rounded-3xl bg-white p-6 ring-1 ring-line sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <Avatar name={pro.name} color={pro.color} />
          <div className="min-w-0">
            <p className="font-semibold">{pro.business}</p>
            <p className="text-sm text-ink-soft">
              {pro.licence ?? `${service?.pro ?? "Pro"} · ${pro.yearsExperience} years experience`}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <button type="button" className="inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-sm font-medium ring-1 ring-line hover:ring-ink/30">
            <MessageSquare className="size-4" /> Message
          </button>
          <button type="button" className="inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-sm font-medium ring-1 ring-line hover:ring-ink/30">
            <Phone className="size-4" /> Call
          </button>
        </div>
      </div>

      <div className="rounded-3xl bg-white p-6 text-sm ring-1 ring-line">
        <h3 className="font-semibold">Payment</h3>
        <dl className="mt-3 space-y-1">
          {quote.kind === "fixed" && <Line line={{ label: "Paid (held until done)", amount: quote.total }} />}
          {quote.kind === "fixed" && isRecurring(job) && (
            <Line line={{ label: "Each visit after that, paid after the visit", amount: quote.total }} />
          )}
          {quote.kind === "visit" && (
            <Line
              line={{ label: isRecurring(job) ? "First visit (held until done)" : "Paid (held until done)", amount: quote.payNow }}
            />
          )}
          {quote.kind === "visit" && isRecurring(job) && (
            <Line line={{ label: "Each visit after that, paid after the visit", amount: quote.total }} />
          )}
          {quote.kind === "quote" && <Line line={{ label: "Deposit paid (held until work starts)", amount: quote.payNow }} />}
          {quote.kind === "callout" && <Line line={{ label: "Call-out paid", amount: quote.payNow }} />}
          {(quote.kind === "callout" || quote.kind === "quote") && (
            <Line
              line={{
                label: "Estimated balance, due when done",
                amount: quote.total - quote.payNow,
                max: quote.totalMax !== undefined ? quote.totalMax - quote.payNow : undefined,
              }}
            />
          )}
        </dl>
      </div>
    </section>
  );
}
