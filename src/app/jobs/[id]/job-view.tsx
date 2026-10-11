"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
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
import { getTrade } from "@/lib/data";
import {
  fixedJobFor,
  jobsSnapshot,
  parseJob,
  quotesFor,
  saveJob,
  subscribeJobs,
  urgencyOptions,
  type Job,
  type Quote,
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
        <p className="mt-2 text-ink-soft">
          In this prototype, jobs are saved in the browser they were created in.
        </p>
        <Link href="/request" className="mt-6 inline-block rounded-full bg-ink px-6 py-3 font-semibold text-white">
          Start a new request
        </Link>
      </div>
    );
  }

  return <JobDetail job={job} />;
}

function JobDetail({ job }: { job: Job }) {
  const fixed = fixedJobFor(job);
  const allQuotes = quotesFor(job).map((q, i) =>
    // A fixed-price job gets one offer at the fixed price, paid in full upfront.
    fixed && i === 0 ? { ...q, total: fixed.price, callout: fixed.price, labour: 0, parts: 0 } : q,
  );
  const quotes = fixed ? allQuotes.slice(0, 1) : allQuotes;
  const accepted = quotes.find((q) => q.id === job.acceptedQuoteId);
  const [paying, setPaying] = useState<Quote | null>(null);

  return (
    <div className="space-y-6">
      <JobSummary job={job} />

      {accepted && job.paidAt ? (
        <Booked job={job} quote={accepted} fixed={Boolean(fixed)} />
      ) : (
        <Offers quotes={quotes} fixed={Boolean(fixed)} emergency={job.urgency === "emergency"} onAccept={setPaying} />
      )}

      {paying && (
        <PaymentSheet
          quote={paying}
          fixed={Boolean(fixed)}
          onClose={() => setPaying(null)}
          onPaid={() => {
            saveJob({ ...job, acceptedQuoteId: paying.id, paidAt: new Date().toISOString() });
            setPaying(null);
          }}
        />
      )}
    </div>
  );
}

function JobSummary({ job }: { job: Job }) {
  const trade = getTrade(job.trade)!;
  const fixed = fixedJobFor(job);
  const urgency = urgencyOptions.find((u) => u.value === job.urgency)!;
  return (
    <section className="rounded-3xl bg-white p-6 ring-1 ring-line sm:p-8">
      <div className="flex flex-wrap items-center gap-2 text-sm text-ink-soft">
        <span>Job #{job.id}</span>
        <span>·</span>
        <span>{trade.name}</span>
        {job.urgency === "emergency" ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 font-medium text-red-700">
            <Siren className="size-3.5" /> Emergency
          </span>
        ) : (
          <span className="rounded-full bg-canvas px-2 py-0.5">{urgency.label}</span>
        )}
      </div>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">{fixed?.name ?? job.problem}</h1>
      {job.description && <p className="mt-2 text-ink-soft">{job.description}</p>}
      <p className="mt-3 inline-flex items-center gap-1.5 text-sm text-ink-soft">
        <MapPin className="size-4" /> {job.address}, {job.suburb}
      </p>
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

function Offers({
  quotes,
  fixed,
  emergency,
  onAccept,
}: {
  quotes: Quote[];
  fixed: boolean;
  emergency: boolean;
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

  const waiting = visible < quotes.length;
  const heading = fixed ? "Your pro" : `Quotes (${visible})`;

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">{heading}</h2>
        {!fixed && !waiting && <p className="text-sm text-ink-soft">Compare and accept one. No charge until you do.</p>}
      </div>

      {quotes.slice(0, visible).map((q) => (
        <QuoteCard key={q.id} quote={q} fixed={fixed} onAccept={() => onAccept(q)} />
      ))}

      {waiting && (
        <div className="flex items-center gap-3 rounded-2xl border border-dashed border-line bg-white p-5 text-sm text-ink-soft">
          <Loader2 className="size-5 animate-spin text-brand-500" />
          {fixed
            ? "Finding an available pro near you…"
            : emergency
              ? "Alerting emergency pros near you…"
              : `Sent to pros near you. ${visible === 0 ? "First quotes usually arrive within minutes." : "More quotes on the way…"}`}
        </div>
      )}
    </section>
  );
}

function QuoteCard({ quote, fixed, onAccept }: { quote: Quote; fixed: boolean; onAccept: () => void }) {
  const { pro } = quote;
  const [open, setOpen] = useState(false);
  return (
    <article className="animate-[fadeIn_.4s_ease-out] rounded-3xl bg-white p-5 ring-1 ring-line sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <Avatar name={pro.name} color={pro.color} size="size-12 text-base" />
        <div className="min-w-0 flex-1 space-y-1.5">
          <Link href={`/pros/${pro.slug}`} className="block text-lg font-semibold hover:underline">
            {pro.business}
          </Link>
          <RatingLine rating={pro.rating} count={pro.reviewCount} />
          <VerifiedBadges pro={pro} compact />
        </div>
        <div className="sm:text-right">
          <p className="text-xs text-ink-soft">{fixed ? "Fixed price" : "Estimated total"}</p>
          <p className="text-2xl font-semibold">{formatMoney(quote.total)}</p>
          <p className="inline-flex items-center gap-1 text-sm text-ink-soft">
            <Clock className="size-4" /> {quote.arrival}
          </p>
        </div>
      </div>

      {!fixed && (
        <>
          <blockquote className="mt-4 rounded-2xl bg-canvas p-4 text-sm">&ldquo;{quote.message}&rdquo;</blockquote>
          <button
            type="button"
            onClick={() => setOpen(!open)}
            className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-ink-soft hover:text-ink"
          >
            Price breakdown <ChevronDown className={`size-4 transition ${open ? "rotate-180" : ""}`} />
          </button>
          {open && (
            <dl className="mt-2 space-y-1 text-sm">
              <Line label="Call-out fee (paid now)" value={quote.callout} />
              <Line label="Labour estimate" value={quote.labour} />
              <Line label="Parts estimate" value={quote.parts} />
              <p className="pt-1 text-xs text-ink-soft">
                If the job turns out bigger, your pro must send an updated quote for you to approve first.
              </p>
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
          {fixed ? `Book for ${formatMoney(quote.total)}` : `Accept and pay ${formatMoney(quote.callout)} call-out`}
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

function Line({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex justify-between">
      <dt className="text-ink-soft">{label}</dt>
      <dd className="font-medium">{formatMoney(value)}</dd>
    </div>
  );
}

function PaymentSheet({
  quote,
  fixed,
  onClose,
  onPaid,
}: {
  quote: Quote;
  fixed: boolean;
  onClose: () => void;
  onPaid: () => void;
}) {
  const [processing, setProcessing] = useState(false);
  const amount = fixed ? quote.total : quote.callout;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-0 sm:items-center sm:p-4" role="dialog" aria-modal>
      <div className="w-full max-w-md rounded-t-3xl bg-white p-6 sm:rounded-3xl">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-xl font-semibold">Confirm booking</h2>
            <p className="text-sm text-ink-soft">{quote.pro.business} · {quote.arrival}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1 hover:bg-canvas">
            <X className="size-5" />
          </button>
        </div>

        <div className="mt-5 rounded-2xl bg-canvas p-4">
          <div className="flex justify-between font-semibold">
            <span>{fixed ? "Fixed price" : "Call-out fee"}</span>
            <span>{formatMoney(amount)}</span>
          </div>
          <p className="mt-1 text-sm text-ink-soft">
            {fixed
              ? "Held securely and released to your pro when the job is done."
              : `The rest (about ${formatMoney(quote.total - quote.callout)}) is paid in the app when the job is done.`}
          </p>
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
          Pay {formatMoney(amount)}
        </button>
        <p className="mt-3 text-center text-xs text-ink-soft">Prototype: no real payment is taken.</p>
      </div>
    </div>
  );
}

function Booked({ job, quote, fixed }: { job: Job; quote: Quote; fixed: boolean }) {
  const { pro } = quote;
  const stages = ["Requested", fixed ? "Booked" : "Quote accepted", "Pro on the way", "Job done", "Review"];
  const current = 2;
  return (
    <section className="space-y-6">
      <div className="rounded-3xl bg-emerald-600 p-6 text-white sm:p-8">
        <span className="grid size-10 place-items-center rounded-full bg-white/20">
          <Check className="size-6" />
        </span>
        <h2 className="mt-4 text-2xl font-semibold">You&apos;re booked with {pro.name}</h2>
        <p className="mt-1 text-white/85">
          {quote.arrival}. We&apos;ll text {job.phone} when {pro.name.split(" ")[0]} is on the way.
        </p>
      </div>

      <ol className="grid grid-cols-5 gap-2 rounded-3xl bg-white p-5 ring-1 ring-line">
        {stages.map((s, i) => (
          <li key={s} className="text-center">
            <span
              className={`mx-auto grid size-8 place-items-center rounded-full text-sm font-semibold ${
                i < current ? "bg-emerald-600 text-white" : i === current ? "bg-brand-500 text-white" : "bg-canvas text-ink-soft"
              }`}
            >
              {i < current ? <Check className="size-4" /> : i + 1}
            </span>
            <span className={`mt-2 block text-[11px] sm:text-xs ${i === current ? "font-semibold" : "text-ink-soft"}`}>{s}</span>
          </li>
        ))}
      </ol>

      <div className="flex flex-col gap-4 rounded-3xl bg-white p-6 ring-1 ring-line sm:flex-row sm:items-center">
        <Avatar name={pro.name} color={pro.color} />
        <div className="flex-1">
          <p className="font-semibold">{pro.business}</p>
          <p className="text-sm text-ink-soft">{pro.licence}</p>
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
        <div className="mt-3 space-y-1">
          <Line label={fixed ? "Paid (held until done)" : "Call-out paid"} value={fixed ? quote.total : quote.callout} />
          {!fixed && <Line label="Estimated balance, due when done" value={quote.total - quote.callout} />}
        </div>
      </div>
    </section>
  );
}
