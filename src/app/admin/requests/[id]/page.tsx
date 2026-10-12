import type { ReactNode } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ExternalLink, LockKeyhole } from "lucide-react";
import { Panel } from "@/components/dashboard-shell";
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
  Empty,
  JobStatusBadge,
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

  return (
    <>
      <BackLink href="/admin/requests">All requests</BackLink>
      <header className="mb-6">
        <p className="text-sm font-medium text-ink-soft">Request #{job.number}</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="min-w-0 text-2xl font-semibold tracking-tight [overflow-wrap:anywhere] sm:text-3xl">{job.title}</h1>
          <JobStatusBadge status={job.status} />
        </div>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 text-ink-soft">
          <ServiceName services={bySlug} slug={job.service} />
          <span aria-hidden>·</span>
          <span className="min-w-0 [overflow-wrap:anywhere]">{job.location.label}</span>
          <span aria-hidden>·</span>
          <span>Sent {formatDateTime(job.createdAt)}</span>
        </p>
      </header>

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
                  <span className="block text-sm text-amber-700">Not on the map, so only matched by service.</span>
                )}
              </Detail>
              {job.listing && (
                <Detail label="Booked from a listing" wide>
                  {job.listing.name} · {listingPrice(job.listing)}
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
                    <a href={src} target="_blank" rel="noreferrer" className="block">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={src}
                        alt={`Photo ${i + 1}`}
                        className="aspect-square w-full rounded-2xl object-cover ring-1 ring-line"
                      />
                    </a>
                  </li>
                ))}
              </ul>
            </Panel>
          )}

          <Panel>
            <PanelTitle>Quotes ({job.quotes.length})</PanelTitle>
            {job.quotes.length ? (
              <ul className="divide-y divide-line">
                {job.quotes.map((q) => (
                  <li key={q.id} className="py-4 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-3">
                      <BusinessName business={q.business} />
                      <QuoteStatusBadge status={q.status} />
                    </div>
                    <p className="mt-1 text-sm">
                      <span className="font-semibold">{quotePrice(q)}</span>
                      <span className="text-ink-soft">
                        {" "}
                        · {quoteTypeLabels[q.priceType]} · {formatDateTime(q.createdAt)}
                      </span>
                    </p>
                    {q.available && <p className="mt-1 text-sm text-ink-soft">Available: {q.available}</p>}
                    {q.message && (
                      <p className="mt-2 rounded-2xl bg-canvas px-4 py-3 text-sm whitespace-pre-line [overflow-wrap:anywhere]">
                        {q.message}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>No quotes yet.</Empty>
            )}
          </Panel>
        </div>

        <div className="min-w-0 space-y-6">
          <Panel>
            <PanelTitle>Customer</PanelTitle>
            <p className="mb-4 flex items-start gap-2 rounded-2xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
              <LockKeyhole className="mt-0.5 size-4 shrink-0" />
              Private. Only the business they book sees these.
            </p>
            <dl className="space-y-4">
              <Detail label="Name">{job.customerName}</Detail>
              <Detail label="Phone">
                <a href={`tel:${job.customerPhone.replace(/\s+/g, "")}`} className="text-brand-700 hover:underline">
                  {job.customerPhone}
                </a>
              </Detail>
              <Detail label="Address">{job.address || <Missing />}</Detail>
              <Detail label="Access notes">
                {job.accessNotes ? <span className="whitespace-pre-line">{job.accessNotes}</span> : <Missing />}
              </Detail>
            </dl>
            <Link
              href={`/jobs/${job.id}`}
              target="_blank"
              className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:underline"
            >
              Their request page <ExternalLink className="size-4" />
            </Link>
          </Panel>

          {job.requested && (
            <Panel>
              <PanelTitle>Asked for</PanelTitle>
              <p className="mb-3 text-sm text-ink-soft">
                The customer asked this business only. Others don&apos;t see the request unless the customer opens it up.
              </p>
              <div className="flex items-start justify-between gap-3">
                <BusinessName business={job.requested} />
                <BusinessStatusBadge status={job.requested.status} />
              </div>
            </Panel>
          )}

          <Panel>
            <PanelTitle>History</PanelTitle>
            <ol className="space-y-2 text-sm">
              <Step label="Sent" at={job.createdAt} />
              <Step label="Booked" at={job.bookedAt} />
              <Step label="Done" at={job.doneAt} />
              <Step label="Cancelled" at={job.cancelledAt} />
            </ol>
          </Panel>

          {canCancel && (
            <Panel>
              <PanelTitle>Cancel request</PanelTitle>
              <p className="mb-4 text-sm text-ink-soft">For spam, duplicates or when the customer asks you to.</p>
              <ConfirmForm
                action={cancelRequest}
                fields={{ id: job.id }}
                label="Cancel request"
                confirmLabel="Yes, cancel it"
                pendingText="Cancelling…"
                warning={
                  <>
                    <p className="font-semibold">Cancel request #{job.number}?</p>
                    <p className="mt-1">
                      Businesses stop seeing it, and the customer&apos;s page shows it as cancelled.
                      {job.status === "booked" && " The booked business sees it as cancelled too."} This can&apos;t be
                      undone.
                    </p>
                  </>
                }
              />
            </Panel>
          )}
        </div>
      </div>
    </>
  );
}

function Missing() {
  return <span className="text-ink-soft">Not given</span>;
}

function BusinessName({ business }: { business: BusinessLink | null }) {
  if (!business) return <p className="text-ink-soft">A deleted business</p>;
  return (
    <Link
      href={`/admin/businesses/${business.id}`}
      className="min-w-0 font-semibold [overflow-wrap:anywhere] hover:underline"
    >
      {business.name}
    </Link>
  );
}

function Step({ label, at }: { label: string; at: string | null }): ReactNode {
  if (!at) return null;
  return (
    <li className="flex justify-between gap-3">
      <span className="font-medium">{label}</span>
      <span className="text-right text-ink-soft">{formatDateTime(at)}</span>
    </li>
  );
}
