import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ExternalLink, FileText, LockKeyhole, XCircle } from "lucide-react";
import { Panel } from "@/components/dashboard-shell";
import { ButtonLink, Notice } from "@/components/ui";
import { appointmentText } from "@/lib/appointments";
import { formatDateTime, whenText } from "@/lib/jobs";
import { listingPrice, quotePrice, quoteTypeLabels } from "@/lib/prices";
import { getAllServices, getRequestDetail, type BusinessLink } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/auth";
import { cancelRequest } from "../../actions";
import { ConfirmForm } from "../../forms";
import { ServiceName } from "../../rows";
import {
  BackLink,
  BusinessStatusBadge,
  Detail,
  JobStatusBadge,
  linkClass,
  Missing,
  PanelTitle,
  QuoteStatusBadge,
} from "../../ui";

export const metadata: Metadata = { title: "Request · Admin" };

export default async function AdminRequestPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireAdmin(`/admin/requests/${id}`);
  const [job, services] = await Promise.all([getRequestDetail(id), getAllServices()]);
  if (!job) notFound();
  const bySlug = new Map(services.map((s) => [s.slug, s]));
  const service = bySlug.get(job.service);
  const canCancel = job.status === "open" || job.status === "booked";
  const history = [
    { label: "Sent", at: job.createdAt },
    { label: "Booked", at: job.bookedAt },
    { label: "Done", at: job.doneAt },
    { label: "Cancelled", at: job.cancelledAt },
  ].filter((step): step is { label: string; at: string } => step.at !== null);

  return (
    <>
      <BackLink href="/admin/requests">Back to all requests</BackLink>
      <header className="mb-6">
        <p className="font-bold text-ink-soft">
          Request <span className="price">#{job.number}</span>
        </p>
        <h1 className="mt-1 text-[1.75rem] leading-tight font-extrabold [overflow-wrap:anywhere] sm:text-[2rem]">
          {job.title}
        </h1>
        <div className="mt-2">
          <JobStatusBadge status={job.status} />
        </div>
        <p className="mt-2 flex flex-wrap items-center gap-x-2 text-ink-soft">
          <ServiceName services={bySlug} slug={job.service} />
          <span aria-hidden>·</span>
          <span className="min-w-0 [overflow-wrap:anywhere]">{job.location.label}</span>
          <span aria-hidden>·</span>
          <span>
            Sent <span className="price">{formatDateTime(job.createdAt)}</span>
          </span>
        </p>
      </header>

      {job.status === "cancelled" && job.cancelledAt && (
        <Notice icon={<XCircle />} className="mb-6">
          Cancelled on <span className="price">{formatDateTime(job.cancelledAt)}</span>
          {job.cancelledBy && ` by the ${job.cancelledBy}`}. Businesses no longer see it.
          {job.cancelReason && <> Reason: &ldquo;{job.cancelReason}&rdquo;</>}
        </Notice>
      )}

      {job.appointment?.startsAt && (
        <Notice tone="leaf" className="mb-6">
          Appointment: {appointmentText(job.appointment.startsAt, job.appointment.hours)}
          {job.appointment.move &&
            `. The ${job.appointment.move.by} asked to move it to ${appointmentText(job.appointment.move.startsAt, job.appointment.hours)}.`}
        </Notice>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-6">
          <Panel>
            <PanelTitle>What they need</PanelTitle>
            <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
              <Detail label="Service">
                <ServiceName services={bySlug} slug={job.service} />
              </Detail>
              <Detail label="Problem">{job.problem || <Missing />}</Detail>
              <Detail label="When">{whenText(job, service?.booking ?? "quote")}</Detail>
              <Detail label="Area">
                {job.location.label}
                {job.location.lat === undefined && (
                  <Notice className="mt-2">Not on the map, so only matched by service.</Notice>
                )}
              </Detail>
              {job.listing && (
                <Detail label="Booked from a listing" wide>
                  {job.listing.name} · <span className="price font-bold">{listingPrice(job.listing)}</span>
                  {job.listing.duration && ` · ${job.listing.duration}`}
                </Detail>
              )}
              <Detail label="Details" wide>
                {job.description ? <span className="whitespace-pre-line">{job.description}</span> : <Missing />}
              </Detail>
            </dl>
          </Panel>

          {job.photos.length > 0 && (
            <Panel>
              <PanelTitle>Photos</PanelTitle>
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {job.photos.map((src, i) => (
                  <li key={i}>
                    <a href={src} target="_blank" rel="noreferrer" className="block rounded-input">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={src}
                        alt={`Photo ${i + 1} of ${job.photos.length}`}
                        className="aspect-square w-full rounded-input border border-line object-cover"
                      />
                    </a>
                  </li>
                ))}
              </ul>
            </Panel>
          )}

          <Panel>
            <PanelTitle>
              Quotes <span className="price font-semibold text-ink-soft">({job.quotes.length})</span>
            </PanelTitle>
            {job.quotes.length ? (
              <ul className="divide-y divide-line">
                {job.quotes.map((q) => (
                  <li key={q.id} className="py-4 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
                      <BusinessName business={q.business} />
                      <QuoteStatusBadge status={q.status} />
                    </div>
                    <p className="mt-1">
                      <span className="price text-lg font-bold">{quotePrice(q)}</span>
                      <span className="text-ink-soft">
                        {" "}
                        · {quoteTypeLabels[q.priceType]} · <span className="price">{formatDateTime(q.createdAt)}</span>
                      </span>
                    </p>
                    {q.startsAt && <p className="mt-1 text-ink-soft">Offered: {appointmentText(q.startsAt, q.hours)}</p>}
                    {q.available && <p className="mt-1 text-ink-soft">Available: {q.available}</p>}
                    {q.message && (
                      <p className="mt-2 rounded-input bg-sand px-4 py-3 whitespace-pre-line [overflow-wrap:anywhere]">
                        {q.message}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="flex items-center gap-2 text-ink-soft">
                <FileText className="size-5 shrink-0" aria-hidden /> No quotes yet.
              </p>
            )}
          </Panel>
        </div>

        <div className="min-w-0 space-y-6">
          <Panel>
            <PanelTitle>Customer</PanelTitle>
            <Notice tone="peach" icon={<LockKeyhole />} className="mb-4">
              Private. Only the business they book sees these.
            </Notice>
            <dl className="space-y-4">
              <Detail label="Name">{job.customerName}</Detail>
              <Detail label="Phone">
                <a href={`tel:${job.customerPhone.replace(/\s+/g, "")}`} className={linkClass}>
                  {job.customerPhone}
                </a>
              </Detail>
              <Detail label="Address">{job.address || <Missing />}</Detail>
              <Detail label="Access notes">
                {job.accessNotes ? <span className="whitespace-pre-line">{job.accessNotes}</span> : <Missing />}
              </Detail>
            </dl>
            <ButtonLink
              href={`/jobs/${job.id}`}
              target="_blank"
              variant="tertiary"
              icon={<ExternalLink aria-hidden />}
              className="mt-3 -ml-3"
            >
              Their request page
            </ButtonLink>
          </Panel>

          {job.requested && (
            <Panel>
              <PanelTitle>Asked for</PanelTitle>
              <p className="mb-3 text-ink-soft">
                The customer asked this business only. Others don&apos;t see the request unless the customer opens it up.
              </p>
              <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
                <BusinessName business={job.requested} />
                <BusinessStatusBadge status={job.requested.status} />
              </div>
            </Panel>
          )}

          <Panel>
            <PanelTitle>History</PanelTitle>
            <ol className="space-y-2">
              {history.map((step) => (
                <li key={step.label} className="flex flex-wrap justify-between gap-x-3">
                  <span className="font-bold">{step.label}</span>
                  <span className="price text-ink-soft">{formatDateTime(step.at)}</span>
                </li>
              ))}
            </ol>
          </Panel>

          {canCancel && (
            <Panel>
              <PanelTitle>Cancel request</PanelTitle>
              <p className="mb-4 text-ink-soft">For spam, duplicates or when the customer asks you to.</p>
              <ConfirmForm
                action={cancelRequest}
                fields={{ id: job.id }}
                label="Cancel request"
                icon={<XCircle aria-hidden />}
                title={`Cancel request #${job.number}?`}
                confirmLabel="Yes, cancel it"
                pendingText="Cancelling…"
                warning={
                  <p>
                    Businesses stop seeing it, and the customer&apos;s page shows it as cancelled.
                    {job.status === "booked" && " The booked business sees it as cancelled too."} This can&apos;t be
                    undone.
                  </p>
                }
              />
            </Panel>
          )}
        </div>
      </div>
    </>
  );
}

function BusinessName({ business }: { business: BusinessLink | null }) {
  if (!business) return <p className="text-ink-soft">A deleted business</p>;
  return (
    <Link href={`/admin/businesses/${business.id}`} className={`${linkClass} min-w-0`}>
      {business.name}
    </Link>
  );
}
